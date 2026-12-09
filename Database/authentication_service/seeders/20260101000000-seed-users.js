"use strict";

/**
 * Seed the `utilisateurs` table for the EduTruck authentication_service.
 *
 * Reads 12 actual user records from data/utilisateurs.json (IDs 1, 17-27).
 * Passwords: admin (ID 1) → Admin@123456, all others → User@123.
 * bcrypt salt rounds = 10. Never stores plaintext passwords.
 *
 * @type {import('sequelize-cli').Seeder}
 */

const fs = require("fs");
const path = require("path");
const bcrypt = require("bcrypt");

const DATA_FILE = path.join(__dirname, "data", "utilisateurs.json");

const ADMIN_EMAIL = "admin@edutruck.local";
const ADMIN_PASSWORD = "Admin@123456";
const USER_PASSWORD = "User@123";
const SALT_ROUNDS = 10;

const VALID_ROLES = ["admin", "etudiant", "enseignant"];
const IGNORED_FIELDS = new Set(["_comment"]);

function loadAndValidateData() {
  if (!fs.existsSync(DATA_FILE)) {
    throw new Error(`Data file not found: ${DATA_FILE}.`);
  }

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch (e) {
    throw new Error(`Could not parse ${DATA_FILE}: ${e.message}.`);
  }

  if (!Array.isArray(parsed)) {
    throw new Error(`Data file must contain a JSON array of user records.`);
  }

  if (parsed.length !== 12) {
    throw new Error(`VALIDATION FAILED: expected exactly 12 user records, found ${parsed.length}.`);
  }

  const admins = parsed.filter((r) => r.role === "admin");
  if (admins.length !== 1) {
    throw new Error(`VALIDATION FAILED: expected exactly 1 admin record, found ${admins.length}.`);
  }

  const admin = admins[0];
  if (admin.email !== ADMIN_EMAIL) {
    throw new Error(`VALIDATION FAILED: admin record email must be "${ADMIN_EMAIL}", got "${admin.email}".`);
  }

  for (let i = 0; i < parsed.length; i++) {
    const r = parsed[i];
    const label = `record #${i + 1} (idUtilisateur=${r.idUtilisateur ?? "?"})`;
    if (r.idUtilisateur == null) {
      throw new Error(`VALIDATION FAILED: ${label} has a null/missing idUtilisateur.`);
    }
    if (!r.nomUtilisateur || String(r.nomUtilisateur).trim() === "") {
      throw new Error(`VALIDATION FAILED: ${label} has an empty nomUtilisateur.`);
    }
    if (!r.email || String(r.email).trim() === "") {
      throw new Error(`VALIDATION FAILED: ${label} has an empty email.`);
    }
    if (!r.role || String(r.role).trim() === "") {
      throw new Error(`VALIDATION FAILED: ${label} has an empty role.`);
    }
    if (!VALID_ROLES.includes(r.role)) {
      throw new Error(`VALIDATION FAILED: ${label} has invalid role "${r.role}". Must be one of: ${VALID_ROLES.join(", ")}.`);
    }
  }

  const nonAdmins = parsed.filter((r) => r.role !== "admin");
  if (nonAdmins.length !== 11) {
    throw new Error(`VALIDATION FAILED: expected 11 non-admin records, found ${nonAdmins.length}.`);
  }

  return parsed;
}

async function up(queryInterface) {
  const records = loadAndValidateData();

  const adminHash = await bcrypt.hash(ADMIN_PASSWORD, SALT_ROUNDS);
  const userHash = await bcrypt.hash(USER_PASSWORD, SALT_ROUNDS);

  const now = new Date();
  const inserted = [];
  const skipped = [];

  for (const r of records) {
    if (r.idUtilisateur != null) {
      const [byId] = await queryInterface.sequelize.query(
        `SELECT "idUtilisateur" FROM utilisateurs WHERE "idUtilisateur" = $1`,
        { bind: [r.idUtilisateur] },
      );
      if (byId.length > 0) {
        skipped.push({ id: r.idUtilisateur, email: r.email, reason: "idUtilisateur exists" });
        continue;
      }
    }

    const [byEmail] = await queryInterface.sequelize.query(
      `SELECT "idUtilisateur" FROM utilisateurs WHERE email = $1`,
      { bind: [r.email] },
    );
    if (byEmail.length > 0) {
      skipped.push({ id: r.idUtilisateur, email: r.email, reason: "email exists" });
      continue;
    }

    const [byUsername] = await queryInterface.sequelize.query(
      `SELECT "idUtilisateur" FROM utilisateurs WHERE "nomUtilisateur" = $1`,
      { bind: [r.nomUtilisateur] },
    );
    if (byUsername.length > 0) {
      throw new Error(`Refusing to seed "${r.email}": username "${r.nomUtilisateur}" already belongs to a different account.`);
    }

    const motDePasse = r.role === "admin" ? adminHash : userHash;

    const row = {};
    for (const [key, value] of Object.entries(r)) {
      if (IGNORED_FIELDS.has(key)) continue;
      row[key] = value;
    }
    row.motDePasse = motDePasse;
    row.actif = r.actif !== false;
    row.doitChangerMotDePasse = r.doitChangerMotDePasse === true;
    row.dateCreation = r.dateCreation || now;
    row.dateModification = r.dateModification || now;

    inserted.push(row);
  }

  if (inserted.length > 0) {
    await queryInterface.bulkInsert("utilisateurs", inserted);
  }

  try {
    await queryInterface.sequelize.query(
      `SELECT setval(pg_get_serial_sequence('utilisateurs', 'idUtilisateur'), COALESCE((SELECT MAX("idUtilisateur") FROM utilisateurs), 0), true);`,
    );
  } catch (e) {
    if (!/pg_get_serial_sequence|does not exist/i.test(e.message)) throw e;
  }

  const validation = await validateSeededDatabase(queryInterface);

  console.log("");
  console.log("============================================================");
  console.log("  [seed-users] RESULT");
  console.log(`    inserted: ${inserted.length}`);
  console.log(`    skipped : ${skipped.length}`);
  console.log("");
  console.log("  POST-INSERT VALIDATION:");
  console.log(`    total users in DB   : ${validation.totalUsers}`);
  console.log(`    admin users in DB   : ${validation.adminCount}`);
  console.log(`    non-admin users in DB: ${validation.nonAdminCount}`);
  console.log(`    admin verifies Admin@123456 : ${validation.adminPasswordOk}`);
  console.log(`    all others verify User@123   : ${validation.userPasswordsOk}`);
  if (!validation.allOk()) {
    console.log("    WARNING: post-insert validation FAILED — see above.");
  } else {
    console.log("    All post-insert checks PASSED.");
  }
  console.log("============================================================");
  console.log("");
}

async function validateSeededDatabase(queryInterface) {
  const [users] = await queryInterface.sequelize.query(
    `SELECT "idUtilisateur", email, role, "motDePasse" FROM utilisateurs ORDER BY "idUtilisateur"`,
  );

  const result = {
    totalUsers: users.length,
    adminCount: users.filter((u) => u.role === "admin").length,
    nonAdminCount: users.filter((u) => u.role !== "admin").length,
    adminPasswordOk: false,
    userPasswordsOk: false,
    allOk() {
      return this.totalUsers === 12 && this.adminCount === 1 && this.nonAdminCount === 11 && this.adminPasswordOk && this.userPasswordsOk;
    },
  };

  if (users.length === 0) return result;

  const adminRow = users.find((u) => u.role === "admin");
  if (adminRow) {
    result.adminPasswordOk = bcrypt.compareSync(ADMIN_PASSWORD, adminRow.motDePasse);
  }

  const nonAdminRows = users.filter((u) => u.role !== "admin");
  if (nonAdminRows.length > 0) {
    result.userPasswordsOk = nonAdminRows.every(
      (u) => bcrypt.compareSync(USER_PASSWORD, u.motDePasse) && !bcrypt.compareSync(ADMIN_PASSWORD, u.motDePasse),
    );
  } else {
    result.userPasswordsOk = false;
  }

  return result;
}

async function down(queryInterface) {
  let ids = [];
  let emails = [];
  try {
    const records = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    ids = records.map((r) => r.idUtilisateur).filter((id) => id != null);
    emails = records.map((r) => r.email);
  } catch (e) {
    console.warn(`[seed-users] down(): could not read ${DATA_FILE}; skipping rollback. (${e.message})`);
    return;
  }

  if (ids.length > 0) {
    await queryInterface.sequelize.query(
      `DELETE FROM utilisateurs WHERE "idUtilisateur" = ANY($1::int[])`,
      { bind: [ids] },
    );
  } else if (emails.length > 0) {
    await queryInterface.sequelize.query(
      `DELETE FROM utilisateurs WHERE email = ANY($1::text[])`,
      { bind: [emails] },
    );
  }

  try {
    await queryInterface.sequelize.query(
      `SELECT setval(pg_get_serial_sequence('utilisateurs', 'idUtilisateur'), COALESCE((SELECT MAX("idUtilisateur") FROM utilisateurs), 0), true);`,
    );
  } catch (e) {
    if (!/pg_get_serial_sequence|does not exist/i.test(e.message)) throw e;
  }
}

module.exports = { up, down };
