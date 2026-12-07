// Rôles autorisés pour verifierEtudiant.
//   node --test src/controllers/verifierEtudiant.test.js
// Aucun paquet ni base requis : modèle et middleware sont remplacés par de faux modules.

const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

const COMPTES = {
  1: { role: "etudiant", actif: true },
  2: { role: "etudiant", actif: false },
};

const FAUX_MODULES = {
  "../models/Utilisateur": { findByPk: async (id) => COMPTES[id] ?? null },
  "../middlewares/authMiddleware": {
    CODES: {
      OK: "OK",
      NON_AUTORISE: "NON_AUTORISE",
      INACTIF: "INACTIF",
      INTROUVABLE: "INTROUVABLE",
    },
    parseUserId: Number,
    identifyCurrentUser: async (jeton) => ({
      code: jeton === "prof-inactif" ? "INACTIF" : "OK",
      user: { role: jeton === "prof-inactif" ? "enseignant" : jeton },
    }),
  },
  bcrypt: {},
};

const chargerOriginal = Module._load;
Module._load = function (request, ...reste) {
  return Object.hasOwn(FAUX_MODULES, request)
    ? FAUX_MODULES[request]
    : chargerOriginal.call(this, request, ...reste);
};
const { verifierEtudiant } = require("./userController");
Module._load = chargerOriginal;

test("admin et enseignant actifs obtiennent le statut du compte", async () => {
  for (const jeton of ["admin", "enseignant"]) {
    assert.equal((await verifierEtudiant({ jeton, idUtilisateur: 1 })).code, "OK");
    assert.equal((await verifierEtudiant({ jeton, idUtilisateur: 2 })).code, "INACTIF");
  }
});

test("étudiant et enseignant désactivé : refusés", async () => {
  for (const jeton of ["etudiant", "prof-inactif"]) {
    const r = await verifierEtudiant({ jeton, idUtilisateur: 1 });
    assert.equal(r.code, "NON_AUTORISE");
  }
});
