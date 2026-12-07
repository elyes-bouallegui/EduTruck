// Tests de GetStudentsByClass.
//   node --test src/tests/getStudentsByClass.test.js
//
// Aucun paquet ni serveur requis : sequelize, le modèle, la base et le client SOAP
// d'authentification sont remplacés par de faux modules. Le vrai contrôleur, les vrais
// validators et le vrai services/authorization.js sont utilisés.
// Limite : le SQL généré par Sequelize et la couche SOAP ne sont PAS exercés.

const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

const GLSI = "Génie Logiciel et Systèmes d'Information (GLSI)";

const etu = (idUtilisateur, niveau, filiere, specialite, groupe, extra = {}) => ({
  idUtilisateur,
  numeroEtudiant: `ETU${idUtilisateur}`,
  niveau,
  filiere,
  specialite,
  groupe,
  actif: true,
  statutAcademique: "APPROUVE",
  ...extra,
});

const BDD = [
  etu(1, "3", "SI", GLSI, "Groupe 1"),
  etu(2, "3", "SI", GLSI, "Groupe 2"),
  etu(3, "3", "TIC", "Télécommunications", "Groupe 1"),
  etu(4, "2", "SI", GLSI, "Groupe 1"),
  etu(5, "3", "SI", GLSI, "Groupe 1", { actif: false }),
  etu(6, "3", "SI", GLSI, "Groupe 1", { statutAcademique: "EN_ATTENTE" }),
];

const Op = { iLike: Symbol("iLike") };

// Imite ILIKE de PostgreSQL : \x littéral, % et _ jokers, casse ignorée.
const iLike = (texte, motif) => {
  const source = motif.replace(/\\(.)|(%)|(_)|(.)/gsu, (_, echappe, pct, tiret, c) => {
    if (pct) return ".*";
    if (tiret) return ".";
    return (echappe ?? c).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  });
  return new RegExp(`^${source}$`, "ius").test(texte);
};

const FauxEtudiant = {
  findAll: async ({ where }) =>
    BDD.filter((e) =>
      Object.entries(where).every(([cle, valeur]) =>
        typeof valeur === "object"
          ? iLike(e[cle], valeur[Op.iLike])
          : e[cle] === valeur,
      ),
    ),
};

// Statut des comptes côté Authentication Service (OK par défaut).
const COMPTES = new Map();
let appelsVerification = [];

const ROLES = { admin: "admin", prof: "enseignant", etudiant: "etudiant" };
const fauxAuthClient = {
  identifierUtilisateur: async (jeton) =>
    ROLES[jeton]
      ? {
          idUtilisateur: 100,
          role: ROLES[jeton],
          actif: true,
          succes: true,
          message: "ok",
          code: "OK",
        }
      : { succes: false, message: "jeton invalide", code: "NON_AUTORISE" },
  verifierEtudiant: async (jeton, idUtilisateur) => {
    appelsVerification.push({ jeton, idUtilisateur });
    const code = COMPTES.get(idUtilisateur) ?? "OK";
    if (code === "PANNE") throw new Error("service indisponible");
    return { succes: code === "OK", message: "", code };
  },
};

const FAUX_MODULES = {
  sequelize: { Op },
  "../models": { Etudiant: FauxEtudiant },
  "./authClient": fauxAuthClient,
  "../config/config": {},
  "../services/assignationGroupe": {},
};

const chargerOriginal = Module._load;
Module._load = function (request, ...reste) {
  return Object.hasOwn(FAUX_MODULES, request)
    ? FAUX_MODULES[request]
    : chargerOriginal.call(this, request, ...reste);
};
const { GetStudentsByClass } = require("../controllers/etudiantController");
Module._load = chargerOriginal;

const chercher = async (criteres, jeton = "prof") => {
  const r = await GetStudentsByClass({ jeton, ...criteres });
  const ids = JSON.parse(r.etudiantsJson).map((e) => e.idUtilisateur);
  assert.equal(r.totalEtudiants, ids.length);
  return { ...r, ids };
};

test.beforeEach(() => {
  COMPTES.clear();
  appelsVerification = [];
});

test("niveau seul : actifs et APPROUVE uniquement", async () => {
  const r = await chercher({ niveau: "3" });
  assert.equal(r.succes, true);
  assert.deepEqual(r.ids, [1, 2, 3]);
});

test("niveau + filiere", async () => {
  assert.deepEqual((await chercher({ niveau: "3", filiere: "SI" })).ids, [1, 2]);
});

test("quatre critères (espaces autour ignorés), admin", async () => {
  const r = await chercher(
    { niveau: " 3 ", filiere: "SI", specialite: GLSI, groupe: "Groupe 1" },
    "admin",
  );
  assert.deepEqual(r.ids, [1]);
});

test("aucun critère ou critères vides : erreur de validation", async () => {
  for (const criteres of [{}, { niveau: "", groupe: "   " }, { classe: "GL2" }]) {
    const r = await chercher(criteres);
    assert.equal(r.succes, false);
    assert.equal(r.code, "DONNEES_INVALIDES");
  }
});

test("type invalide : erreur de validation", async () => {
  const r = await chercher({ niveau: { x: "3" } });
  assert.equal(r.code, "DONNEES_INVALIDES");
});

test("valeurs inexistantes : liste vide sans erreur", async () => {
  const r = await chercher({ niveau: "9", filiere: "XYZ" });
  assert.equal(r.succes, true);
  assert.deepEqual(r.ids, []);
});

test("rôle étudiant ou jeton invalide : refusé, aucune donnée", async () => {
  for (const jeton of ["etudiant", "inconnu"]) {
    const r = await chercher({ niveau: "3" }, jeton);
    assert.equal(r.succes, false);
    assert.equal(r.code, "NON_AUTORISE");
    assert.deepEqual(r.ids, []);
  }
});

test("casse différente sur les quatre critères, accents compris", async () => {
  const r = await chercher({
    niveau: "3",
    filiere: "si",
    specialite: GLSI.toUpperCase(),
    groupe: "gROUPE 1",
  });
  assert.deepEqual(r.ids, [1]);
  assert.deepEqual(
    (await chercher({ specialite: "télécommunications" })).ids,
    [3],
  );
  // La valeur renvoyée reste celle qui est stockée.
  assert.equal(JSON.parse(r.etudiantsJson)[0].groupe, "Groupe 1");
});

test("les jokers sont pris littéralement, pas de correspondance partielle", async () => {
  for (const groupe of ["%", "Groupe _", "Groupe"]) {
    assert.deepEqual((await chercher({ groupe })).ids, []);
  }
});

test("compte désactivé ou introuvable : exclu (enseignant et admin)", async () => {
  COMPTES.set(1, "INACTIF");
  COMPTES.set(2, "INTROUVABLE");
  for (const jeton of ["prof", "admin"]) {
    const r = await chercher({ niveau: "3" }, jeton);
    assert.equal(r.succes, true);
    assert.deepEqual(r.ids, [3]);
  }
  // Le jeton de l'appelant est transmis à l'Authentication Service.
  assert.equal(appelsVerification[0].jeton, "prof");
});

test("statut invérifiable : aucune liste renvoyée", async () => {
  for (const code of ["PANNE", "ERREUR", "NON_AUTORISE"]) {
    COMPTES.set(2, code);
    const r = await chercher({ niveau: "3" });
    assert.equal(r.succes, false);
    assert.equal(r.code, code === "NON_AUTORISE" ? "NON_AUTORISE" : "ERREUR");
    assert.deepEqual(r.ids, []);
  }
});

test("plus d'un lot : tous les comptes sont vérifiés", async () => {
  const ajoutes = Array.from({ length: 25 }, (_, i) =>
    etu(200 + i, "1", "SI", GLSI, "Groupe 1"),
  );
  BDD.push(...ajoutes);
  try {
    COMPTES.set(224, "INACTIF");
    const r = await chercher({ niveau: "1" });
    assert.equal(r.ids.length, 24);
    assert.equal(appelsVerification.length, 25);
  } finally {
    BDD.splice(-ajoutes.length);
  }
});
