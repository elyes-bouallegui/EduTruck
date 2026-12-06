// Run from the matiere-service folder:  node --test tests/assignmentIntegrity.test.js
// No database, no network: models and the auth SOAP client are replaced by
// in-memory fakes; the REAL controller code and the REAL classify() run.
const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("module");
const path = require("path");

/* ---------------- fakes ---------------- */
const Op = { ne: Symbol("ne"), in: Symbol("in"), iLike: Symbol("iLike") };

// authentication-service state: 1 = admin, 2 = active teacher, 3 = inactive teacher, 4 = student
const AUTH_USERS = new Map([
  [1, { role: "admin", actif: true }],
  [2, { role: "enseignant", actif: true }],
  [3, { role: "enseignant", actif: false }],
  [4, { role: "etudiant", actif: true }],
  [7, { role: "enseignant", actif: true }], // teacher without any specialty
  [8, { role: "enseignant", actif: true }], // second ACTIVE teacher (specialty: SPEC)
]);

const SPEC = "Génie Logiciel et Systèmes d'Information (GLSI)";
const SPEC_B = "Réseaux";
const SPEC_C = "Données";
const ALL_SPECS = [SPEC, SPEC_B, SPEC_C, "Autre"];

const mkMatiere = (id, nom, specialite) => {
  const m = { id, nom_matiere: nom, coefficient: 2, description: null, niveau: "1", filiere: "SI", specialite };
  m.update = async (v) => Object.assign(m, v);
  return m;
};

let db;
const resetDb = () => {
  db = {
    matieres: [mkMatiere(10, "Algo", SPEC), mkMatiere(11, "Math", "Autre")],
    em: [],
    specs: [{ enseignantId: 2, specialite: SPEC }, { enseignantId: 3, specialite: SPEC }, { enseignantId: 8, specialite: SPEC }],
    nextId: 1,
  };
};

// where-clause matcher: plain equality, or { [Op.in]: [...] }
const match = (row, where = {}) =>
  Object.entries(where).every(([k, v]) =>
    v && typeof v === "object" && v[Op.in] ? v[Op.in].includes(row[k]) : row[k] === v,
  );

const EnseignantMatiere = {
  findAll: async ({ where }) => db.em.filter((r) => match(r, where)),
  findOne: async ({ where }) =>
    db.em.find(
      (r) =>
        r.matiereId === where.matiereId &&
        r.isResponsable === where.isResponsable &&
        r.enseignantId !== where.enseignantId[Op.ne],
    ) || null,
  findOrCreate: async ({ where, defaults }) => {
    let row = db.em.find(
      (r) => r.enseignantId === where.enseignantId && r.matiereId === where.matiereId,
    );
    if (row) return [Object.assign(row, { update: async (v) => Object.assign(row, v) }), false];
    row = { id: db.nextId++, ...where, ...defaults, update: async (v) => Object.assign(row, v) };
    db.em.push(row);
    return [row, true];
  },
};

const EnseignantSpecialite = {
  sequelize: { transaction: async (fn) => fn({}) },
  findOne: async ({ where }) => db.specs.find((s) => match(s, where)) || null,
  findAll: async ({ where }) => db.specs.filter((s) => match(s, where)),
  destroy: async ({ where }) => { db.specs = db.specs.filter((s) => !match(s, where)); },
  bulkCreate: async (rows) => { db.specs.push(...rows); },
};

const stubs = {
  sequelize: { Op },
  "../config/classes": {
    NIVEAUX: ["1", "2", "3", "M"],
    FILIERES: { SI: { niveaux: ["1", "2", "3"], specialites: ALL_SPECS } },
    SPECIALITES: ALL_SPECS,
  },
  "../services/authorization": { authenticate: async () => ({ ok: true }) },
  "../services/authClient": {
    verifierAdmin: async () => ({ succes: true }),
    verifierEnseignant: async (_jeton, id) => {
      if (stubs.__override) return stubs.__override;
      const u = AUTH_USERS.get(id);
      if (!u || u.role !== "enseignant") return { succes: false, message: "Enseignant introuvable." };
      if (u.actif === false) return { succes: false, message: "Compte enseignant désactivé." };
      return { succes: true, message: "Enseignant valide." };
    },
  },
  "../models": {
    Matiere: {
      findByPk: async (id) => db.matieres.find((m) => m.id === id) || null,
      findOne: async ({ where }) => db.matieres.find((m) => match(m, where)) || null,
      findAll: async ({ where }) =>
        db.matieres.filter((m) => match(m, where)).sort((a, b) => a.nom_matiere.localeCompare(b.nom_matiere)),
    },
    EnseignantMatiere,
    EnseignantSpecialite,
  },
};

const origLoad = Module._load;
Module._load = function (request, ...rest) {
  return request in stubs ? stubs[request] : origLoad.call(this, request, ...rest);
};
const controller = require(path.join(__dirname, "../controllers/matiereController.js"));
const { classify } = require("../scripts/auditAssignments.js");

const assign = (enseignantId, matiereId = 10, role = { isResponsable: false, isCoEnseignant: true, isTP: false }) =>
  controller.assignEnseignantToMatiere({ jeton: "t", enseignantId, matiereId, ...role });

test.beforeEach(() => {
  resetDb();
  delete stubs.__override;
});

/* ---------------- write-path validation ---------------- */
test("admin account (id 1) cannot be assigned", async () => {
  const r = await assign(1);
  assert.equal(r.success, false);
  assert.equal(db.em.length, 0);
});

test("unknown teacher ids (6, 23) are refused", async () => {
  for (const id of [6, 23]) assert.equal((await assign(id)).success, false);
  assert.equal(db.em.length, 0);
});

test("student and inactive teacher are refused", async () => {
  assert.equal((await assign(4)).success, false);
  const r = await assign(3);
  assert.equal(r.success, false);
  assert.match(r.message, /désactivé/);
  assert.equal(db.em.length, 0);
});

test("teacher with the wrong specialty is refused (valid account, no matching specialty)", async () => {
  const r = await assign(2, 11); // subject 11 requires "Autre"
  assert.equal(r.success, false);
  assert.match(r.message, /required specialty/);
  assert.equal((await assign(7)).success, false); // no specialty at all
  assert.equal(db.em.length, 0);
});

test("fail closed: a non-boolean `succes` from auth-service is not accepted", async () => {
  stubs.__override = { succes: "true", message: "?" };
  assert.equal((await assign(2)).success, false);
  stubs.__override = undefined;
  stubs.__override = null;
});

test("valid teacher + matching specialty is assigned; response shape unchanged", async () => {
  const r = await assign(2);
  assert.equal(r.success, true);
  assert.deepEqual(Object.keys(r.assignment).sort(), [
    "enseignantId", "id", "isCoEnseignant", "isResponsable", "isTP", "matiereId",
  ]);
});

/* ---------------- duplicates ---------------- */
test("assigning the same teacher to the same subject twice never creates a 2nd row", async () => {
  const a = await assign(2, 10, { isResponsable: false, isCoEnseignant: true, isTP: false });
  const b = await assign(2, 10, { isResponsable: false, isCoEnseignant: false, isTP: true });
  assert.equal(a.success && b.success, true);
  assert.equal(db.em.length, 1);
  assert.equal(db.em[0].isTP, true); // role updated in place, as before
  assert.match(b.message, /updated/);
});

/* ---------------- audit classification ---------------- */
test("classify() flags exactly the problem rows from the report", () => {
  const usersById = new Map(AUTH_USERS);
  const assignments = [
    { id: 1, enseignantId: 1, matiereId: 10, isCoEnseignant: true },  // admin
    { id: 2, enseignantId: 6, matiereId: 10, isCoEnseignant: true },  // missing
    { id: 3, enseignantId: 23, matiereId: 10, isTP: true },           // missing
    { id: 4, enseignantId: 2, matiereId: 10, isCoEnseignant: true },  // valid
    { id: 5, enseignantId: 2, matiereId: 10, isCoEnseignant: true },  // identical duplicate
    { id: 6, enseignantId: 2, matiereId: 10, isTP: true },            // duplicate, other role
    { id: 7, enseignantId: 3, matiereId: 10, isTP: true },            // inactive
    { id: 8, enseignantId: 2, matiereId: 11, isTP: true },            // specialty mismatch
  ];
  const { findings, orphanSpecialites } = classify({
    assignments, matieres: db.matieres, specialites: [...db.specs, { enseignantId: 6, specialite: SPEC }], usersById,
  });
  const by = Object.fromEntries(findings.map((f) => [f.id, f]));

  assert.deepEqual(by[1].issues, ["NOT_TEACHER"]);
  assert.deepEqual(by[2].issues, ["NOT_FOUND"]);
  assert.deepEqual(by[3].issues, ["NOT_FOUND"]);
  assert.equal(by[4], undefined); // the valid, first row is never touched
  assert.deepEqual(by[5].issues, ["DUPLICATE"]);
  assert.equal(by[5].action, "QUARANTINE");
  assert.deepEqual(by[6].issues, ["DUPLICATE_DIFFERENT_ROLES"]);
  assert.equal(by[6].action, "REPORT_ONLY"); // needs a human decision
  assert.deepEqual(by[7].issues, ["INACTIVE_TEACHER"]);
  assert.equal(by[7].action, "REPORT_ONLY"); // never auto-removed
  assert.deepEqual(by[8].issues, ["SPECIALITE_MISMATCH"]);
  assert.equal(by[8].action, "REPORT_ONLY");
  assert.deepEqual(orphanSpecialites.map((s) => s.enseignantId), [6]);
});

/* ---------------- guard: removing a teacher specialty ---------------- */
const setSpecs = (enseignantId, specialites) =>
  controller.setEnseignantSpecialites({ jeton: "t", enseignantId, specialites });
const specsOf = (id) => db.specs.filter((x) => x.enseignantId === id).map((x) => x.specialite).sort();

test("cannot remove a specialty still required by an assigned subject", async () => {
  await assign(2, 10); // Algo requires SPEC
  const r = await setSpecs(2, []);
  assert.equal(r.success, false);
  assert.match(r.message, /Algo/);
  assert.deepEqual(specsOf(2), [SPEC]); // nothing was written
  assert.deepEqual(Object.keys(r).sort(), ["message", "success"]); // WSDL shape
});

test("removal is allowed once the teacher is unassigned from the subject", async () => {
  await assign(2, 10);
  db.em = [];
  assert.equal((await setSpecs(2, [])).success, true);
  assert.deepEqual(specsOf(2), []);
});

test("adding a specialty, or resending the same list, is never blocked", async () => {
  await assign(2, 10);
  assert.equal((await setSpecs(2, [SPEC, SPEC_B])).success, true);
  assert.deepEqual(specsOf(2), [SPEC_B, SPEC].sort());
  assert.equal((await setSpecs(2, [SPEC, SPEC_B])).success, true);
});

test("removing an UNRELATED specialty is allowed while the needed one is kept", async () => {
  db.specs.push({ enseignantId: 2, specialite: SPEC_B });
  await assign(2, 10); // needs SPEC
  assert.equal((await setSpecs(2, [SPEC])).success, true);
  assert.deepEqual(specsOf(2), [SPEC]);
});

test("a legacy inconsistency does not block unrelated edits", async () => {
  db.em.push({ id: 99, enseignantId: 8, matiereId: 11, isCoEnseignant: true }); // 8 lacks "Autre"
  assert.equal((await setSpecs(8, [SPEC, SPEC_B])).success, true);
  assert.deepEqual(specsOf(8), [SPEC_B, SPEC].sort());
});

/* ---------------- guard: changing a subject's specialty ---------------- */
const edit = (id, specialite, nom_matiere) =>
  controller.updateMatiere({
    jeton: "t", id, nom_matiere: nom_matiere ?? db.matieres.find((m) => m.id === id).nom_matiere,
    coefficient: 2, niveau: "1", filiere: "SI", specialite,
  });

test("cannot change a subject's specialty when an assigned teacher lacks the new one", async () => {
  db.specs.push({ enseignantId: 2, specialite: SPEC_B }); // 2 qualified for SPEC_B, 8 is not
  assert.equal((await assign(2, 10)).success, true);
  assert.equal((await assign(8, 10)).success, true);
  assert.equal(db.em.length, 2); // both really assigned: the guard is not vacuous
  const r = await edit(10, SPEC_B);
  assert.equal(r.success, false);
  assert.match(r.message, /teacher\(s\) 8 /);
  assert.equal(db.matieres[0].specialite, SPEC); // unchanged
  assert.deepEqual(Object.keys(r).sort(), ["message", "success"]);
});

test("specialty change is allowed when every assigned teacher has the new specialty", async () => {
  db.specs.push({ enseignantId: 2, specialite: SPEC_B }, { enseignantId: 8, specialite: SPEC_B });
  assert.equal((await assign(2, 10)).success, true);
  assert.equal((await assign(8, 10)).success, true);
  assert.equal(db.em.length, 2);
  const r = await edit(10, SPEC_B);
  assert.equal(r.success, true);
  assert.equal(db.matieres[0].specialite, SPEC_B);
});

test("specialty change is allowed for a subject with no assignments", async () => {
  assert.equal((await edit(10, SPEC_C)).success, true);
});

test("renaming a subject (same specialty) is never blocked, even with legacy mismatches", async () => {
  db.em.push({ id: 99, enseignantId: 8, matiereId: 11, isCoEnseignant: true }); // 8 lacks "Autre"
  const r = await edit(11, "Autre", "Maths avancées");
  assert.equal(r.success, true);
  assert.equal(db.matieres[1].nom_matiere, "Maths avancées");
});

/* ---------------- audit: missing users / valid rows ---------------- */
const base = () => ({
  matieres: [{ id: 10, specialite: SPEC }],
  specialites: [{ enseignantId: 2, specialite: SPEC }, { enseignantId: 3, specialite: SPEC }, { enseignantId: 8, specialite: SPEC }],
});

test("audit: valid active teacher with matching specialty produces NO finding", () => {
  const { findings } = classify({
    ...base(), usersById: new Map(AUTH_USERS),
    assignments: [{ id: 1, enseignantId: 2, matiereId: 10, isCoEnseignant: true },
                  { id: 2, enseignantId: 8, matiereId: 10, isTP: true }],
  });
  assert.deepEqual(findings, []);
});

test("audit: only rows with NOT_FOUND / NOT_TEACHER / identical duplicate are ever QUARANTINE", () => {
  const { findings } = classify({
    ...base(), usersById: new Map(AUTH_USERS),
    assignments: [
      { id: 1, enseignantId: 2, matiereId: 10, isCoEnseignant: true },  // valid
      { id: 2, enseignantId: 99, matiereId: 10, isCoEnseignant: true }, // missing user
      { id: 3, enseignantId: 4, matiereId: 10, isCoEnseignant: true },  // student
      { id: 4, enseignantId: 3, matiereId: 10, isTP: true },            // inactive teacher? (3 is inactive in AUTH_USERS)
    ],
  });
  const quarantined = findings.filter((f) => f.action === "QUARANTINE").map((f) => f.id).sort();
  assert.deepEqual(quarantined, [2, 3]);
  assert.ok(!findings.some((f) => f.id === 1), "the valid row must not appear at all");
  assert.equal(findings.find((f) => f.id === 4).action, "REPORT_ONLY");
});

test("audit: a user list that is missing a teacher marks ONLY that teacher's rows NOT_FOUND", () => {
  const users = new Map(AUTH_USERS);
  users.delete(2);
  const { findings } = classify({
    ...base(), usersById: users,
    assignments: [{ id: 1, enseignantId: 2, matiereId: 10, isCoEnseignant: true },
                  { id: 2, enseignantId: 7, matiereId: 10, isCoEnseignant: true }],
  });
  assert.deepEqual(findings.map((f) => [f.id, f.issues[0]]), [[1, "NOT_FOUND"], [2, "SPECIALITE_MISMATCH"]]);
});
