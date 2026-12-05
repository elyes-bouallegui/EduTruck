#!/usr/bin/env node
/* eslint-disable no-console */
//
// Audit of enseignant_matieres (matiere_db) against authentication-service.
//
//  - matiere_db and authentication_db stay independent: users are read ONLY
//    through existing authentication-service SOAP operations (listerUtilisateurs).
//  - DEFAULT = DRY RUN. Nothing is written to the database. A JSON report is
//    written to ./reports/.
//  - With --apply, rows that are certainly invalid are MOVED (never just deleted)
//    to the table enseignant_matieres_quarantine, in one transaction, with the
//    reason. They can be restored with plain SQL (see scripts/sql).
//
// Usage (from the matiere-service folder):
//   ADMIN_JETON=<admin jwt>                       node scripts/auditAssignments.js
//   ADMIN_IDENTIFIANT=.. ADMIN_MOT_DE_PASSE=..    node scripts/auditAssignments.js
//   ... same ...                                  node scripts/auditAssignments.js --apply
//
// Flags:  --apply  quarantine NOT_FOUND / NOT_TEACHER / DUPLICATE rows
//         --force  skip the "wrong auth database?" safety stop
//
// Finding codes
//   NOT_FOUND                 teacher id does not exist in authentication-service  -> quarantine
//   NOT_TEACHER               id exists but role is not "enseignant" (admin...)    -> quarantine
//   DUPLICATE                 same (teacher, subject) again, identical roles       -> quarantine (the lowest id is kept)
//   DUPLICATE_DIFFERENT_ROLES same pair again with different roles                 -> report only (human decision)
//   INACTIVE_TEACHER          teacher account deactivated                          -> report only (may be reactivated)
//   SPECIALITE_MISMATCH       teacher lacks the subject's specialty                -> report only (fix specialties or unassign)
//   MATIERE_MISSING           subject no longer exists                             -> report only

try {
  require("dotenv").config();
} catch {
  /* dotenv is optional */
}

const fs = require("fs");
const path = require("path");

const AUTO_QUARANTINE = new Set(["NOT_FOUND", "NOT_TEACHER", "DUPLICATE"]);
const ROLE_FLAGS = ["isResponsable", "isCoEnseignant", "isTP"];

/* ------------------------------------------------------------------ */
/* Pure classification (no I/O, unit-testable)                         */
/* ------------------------------------------------------------------ */
// usersById : Map<number, { role: string, actif: boolean }>
function classify({ assignments, matieres, specialites, usersById }) {
  const matiereById = new Map(matieres.map((m) => [m.id, m]));

  const specsByTeacher = new Map();
  for (const s of specialites) {
    if (!specsByTeacher.has(s.enseignantId)) {
      specsByTeacher.set(s.enseignantId, new Set());
    }
    specsByTeacher.get(s.enseignantId).add(s.specialite);
  }

  const firstByPair = new Map();
  const findings = [];

  for (const a of [...assignments].sort((x, y) => x.id - y.id)) {
    const issues = [];
    const user = usersById.get(a.enseignantId);
    const isTeacher = user?.role === "enseignant";

    if (!user) issues.push("NOT_FOUND");
    else if (!isTeacher) issues.push("NOT_TEACHER");
    else if (user.actif === false) issues.push("INACTIVE_TEACHER");

    const matiere = matiereById.get(a.matiereId);
    if (!matiere) {
      issues.push("MATIERE_MISSING");
    } else if (
      isTeacher &&
      !specsByTeacher.get(a.enseignantId)?.has(matiere.specialite)
    ) {
      issues.push("SPECIALITE_MISMATCH");
    }

    const key = `${a.enseignantId}:${a.matiereId}`;
    const first = firstByPair.get(key);
    let keptId = null;
    if (!first) {
      firstByPair.set(key, a);
    } else {
      keptId = first.id;
      const same = ROLE_FLAGS.every(
        (f) => Boolean(first[f]) === Boolean(a[f]),
      );
      issues.push(same ? "DUPLICATE" : "DUPLICATE_DIFFERENT_ROLES");
    }

    if (issues.length) {
      const auto = issues.filter((i) => AUTO_QUARANTINE.has(i));
      findings.push({
        id: a.id,
        enseignantId: a.enseignantId,
        matiereId: a.matiereId,
        isResponsable: Boolean(a.isResponsable),
        isCoEnseignant: Boolean(a.isCoEnseignant),
        isTP: Boolean(a.isTP),
        createdAt: a.createdAt ?? null,
        issues,
        action: auto.length ? "QUARANTINE" : "REPORT_ONLY",
        reason: auto.length
          ? auto.join("+") + (keptId ? `(keeps#${keptId})` : "")
          : null,
      });
    }
  }

  // Specialties declared for ids that are not teachers (report only)
  const orphanSpecialites = specialites.filter(
    (s) => usersById.get(s.enseignantId)?.role !== "enseignant",
  );

  return { findings, orphanSpecialites };
}

/* ------------------------------------------------------------------ */
/* I/O                                                                 */
/* ------------------------------------------------------------------ */
async function getToken(authClient) {
  if (process.env.ADMIN_JETON) return process.env.ADMIN_JETON;

  const { ADMIN_IDENTIFIANT, ADMIN_MOT_DE_PASSE } = process.env;
  if (!ADMIN_IDENTIFIANT || !ADMIN_MOT_DE_PASSE) {
    throw new Error(
      "Set ADMIN_JETON, or ADMIN_IDENTIFIANT and ADMIN_MOT_DE_PASSE.",
    );
  }

  const r = await authClient.seConnecter(ADMIN_IDENTIFIANT, ADMIN_MOT_DE_PASSE);
  if (r?.succes !== true || !r.jeton || r.role !== "admin") {
    throw new Error(`Admin login failed: ${r?.message || "not an admin"}`);
  }
  return r.jeton;
}

async function loadUsers(authClient, jeton) {
  const usersById = new Map();

  for (const role of ["admin", "enseignant", "etudiant"]) {
    const r = await authClient.listerUtilisateurs(jeton, role);
    if (r?.succes !== true) {
      // Never guess: if auth-service cannot answer, we stop.
      throw new Error(`listerUtilisateurs(${role}) failed: ${r?.message}`);
    }
    for (const u of JSON.parse(r.utilisateursJson || "[]")) {
      usersById.set(Number(u.idUtilisateur), { role, actif: u.actif });
    }
  }
  return usersById;
}

async function quarantine(sequelize, rows) {
  await sequelize.transaction(async (transaction) => {
    // LIKE copies the columns only (no PK / sequence / default): a plain archive.
    await sequelize.query(
      `CREATE TABLE IF NOT EXISTS enseignant_matieres_quarantine
         (LIKE enseignant_matieres,
          "quarantineReason" TEXT NOT NULL DEFAULT '',
          "quarantinedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW())`,
      { transaction },
    );

    const byReason = new Map();
    for (const r of rows) {
      if (!byReason.has(r.reason)) byReason.set(r.reason, []);
      byReason.get(r.reason).push(r.id);
    }

    for (const [reason, ids] of byReason) {
      // RETURNING gives an exact, driver-independent count of the rows touched.
      const copied = await sequelize.query(
        `INSERT INTO enseignant_matieres_quarantine
           SELECT em.*, :reason, NOW()
           FROM enseignant_matieres em WHERE em."id" IN (:ids)
           RETURNING "id"`,
        {
          replacements: { reason, ids },
          transaction,
          type: sequelize.QueryTypes.SELECT,
        },
      );
      const deleted = await sequelize.query(
        `DELETE FROM enseignant_matieres WHERE "id" IN (:ids) RETURNING "id"`,
        {
          replacements: { ids },
          transaction,
          type: sequelize.QueryTypes.SELECT,
        },
      );
      // Any mismatch throws -> the whole transaction is rolled back.
      if (copied.length !== ids.length || deleted.length !== ids.length) {
        throw new Error(
          `Copy/delete count mismatch for "${reason}" ` +
            `(expected ${ids.length}, copied ${copied.length}, deleted ${deleted.length}).`,
        );
      }
    }
  });
}

async function main() {
  const apply = process.argv.includes("--apply");
  const force = process.argv.includes("--force");

  const { Matiere, EnseignantMatiere, EnseignantSpecialite } = require("../models");
  const authClient = require("../services/authClient");
  const sequelize = EnseignantMatiere.sequelize;

  try {
    const jeton = await getToken(authClient);
    const usersById = await loadUsers(authClient, jeton);

    const [assignments, matieres, specialites] = await Promise.all([
      EnseignantMatiere.findAll({ raw: true }),
      Matiere.findAll({ attributes: ["id", "specialite"], raw: true }),
      EnseignantSpecialite.findAll({ raw: true }),
    ]);

    const { findings, orphanSpecialites } = classify({
      assignments,
      matieres,
      specialites,
      usersById,
    });

    // ---- report -----------------------------------------------------
    console.log(
      `\nAuth users loaded: ${usersById.size} | assignments: ${assignments.length} | findings: ${findings.length}`,
    );
    if (findings.length) {
      console.table(
        findings.map((f) => ({
          id: f.id,
          enseignantId: f.enseignantId,
          matiereId: f.matiereId,
          createdAt: f.createdAt && new Date(f.createdAt).toISOString(),
          issues: f.issues.join(", "),
          action: f.action,
        })),
      );
    }
    if (orphanSpecialites.length) {
      console.log(
        `Specialties for non-teacher ids (report only): ` +
          orphanSpecialites
            .map((s) => `${s.enseignantId}:${s.specialite}`)
            .join(" | "),
      );
    }

    fs.mkdirSync(path.join(process.cwd(), "reports"), { recursive: true });
    const file = path.join(
      process.cwd(),
      "reports",
      `assignment-audit-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
    );
    fs.writeFileSync(
      file,
      JSON.stringify({ findings, orphanSpecialites }, null, 2),
    );
    console.log(`Report written: ${file}`);

    // ---- apply ------------------------------------------------------
    const toQuarantine = findings.filter((f) => f.action === "QUARANTINE");

    if (!apply) {
      console.log(
        `\nDRY RUN: no change made. ${toQuarantine.length} row(s) would be quarantined with --apply.`,
      );
      return;
    }

    // Safety stops: refuse to act when auth-service looks like the wrong source.
    const teacherCount = [...usersById.values()].filter(
      (u) => u.role === "enseignant",
    ).length;
    const allMissing =
      assignments.length > 0 &&
      assignments.every((a) => !usersById.has(a.enseignantId));
    if ((usersById.size === 0 || teacherCount === 0 || allMissing) && !force) {
      throw new Error(
        "Safety stop: authentication-service returned no teachers, or none of the " +
          "assignment teacher ids exist there. Is AUTH_WSDL_URL pointing at the right " +
          "service/database? Re-run with --force only if this is expected.",
      );
    }

    if (toQuarantine.length === 0) {
      console.log("Nothing to quarantine.");
      return;
    }

    await quarantine(sequelize, toQuarantine);
    console.log(
      `\nQuarantined ${toQuarantine.length} row(s) into enseignant_matieres_quarantine.`,
    );
    console.log(
      "REPORT_ONLY rows (inactive teacher, specialty mismatch, ...) were left untouched.",
    );
  } finally {
    await sequelize.close();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("Audit failed:", error.message);
    process.exitCode = 1;
  });
}

module.exports = { classify, quarantine };
