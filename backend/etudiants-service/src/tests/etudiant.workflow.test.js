// Tests minimaux du workflow du profil académique.
// À placer dans tests/ (à côté de controllers/, services/, utils/), puis lancer :
//   node --test tests/etudiant.workflow.test.js
//
// Ils n'ont besoin ni de PostgreSQL, ni de l'Authentication Service, ni des paquets
// sequelize / soap : le modèle Etudiant et le client SOAP d'authentification sont
// remplacés par de faux modules en mémoire. Le vrai services/authorization.js, les vrais
// validators et le vrai contrôleur sont utilisés.
// Limite : le vrai modèle Sequelize (setters, validations, contraintes SQL) n'est PAS
// exercé ; le faux modèle ne reproduit que le hook profilAcademiqueValide.

const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

const { erreurProfilAcademique } = require("../utils/validators");

// ---------- Faux modules ----------

const { Op } = require("sequelize");
const BDD = new Map(); // idUtilisateur -> données

// Reproduit le hook profilAcademiqueValide du modèle Etudiant.
const validerModele = (e) => {
  if (!["EN_ATTENTE", "APPROUVE"].includes(e.statutAcademique)) return;
  const message = erreurProfilAcademique({
    niveau: e.niveau,
    filiere: e.filiere,
    specialite: e.specialite,
  });
  if (message) {
    const erreur = new Error(message);
    erreur.name = "SequelizeValidationError";
    erreur.errors = [{ message }];
    throw erreur;
  }
};

class FauxEtudiant {
  constructor(valeurs) {
    Object.assign(
      this,
      {
        numeroEtudiant: null,
        niveau: null,
        filiere: null,
        specialite: null,
        dateNaissance: null,
        statutAcademique: "NON_RENSEIGNE",
        motifRefus: null,
        actif: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      valeurs,
    );
  }
  set(valeurs) {
    Object.assign(this, valeurs);
  }
  async save() {
    validerModele(this);
    this.updatedAt = new Date();
    BDD.set(this.idUtilisateur, { ...this }); // copie : un échec ne modifie pas la "base"
    return this;
  }
  static async create(valeurs) {
    return new FauxEtudiant(valeurs).save();
  }
  static async findByPk(id) {
    return BDD.has(id) ? new FauxEtudiant(BDD.get(id)) : null;
  }
  static async findOne({ where }) {
    const autre = where.idUtilisateur[Op.ne];
    const trouve = [...BDD.values()].find(
      (e) =>
        e.numeroEtudiant === where.numeroEtudiant && e.idUtilisateur !== autre,
    );
    return trouve ? new FauxEtudiant(trouve) : null;
  }
}

const COMPTES = {
  "jeton-etu-1": { idUtilisateur: 1, role: "etudiant" },
  "jeton-etu-2": { idUtilisateur: 2, role: "etudiant" },
  "jeton-admin": { idUtilisateur: 10, role: "admin" },
};

// Même forme de réponse que l'Authentication Service : { idUtilisateur, role, actif, succes, message, code }.
const fauxAuthClient = {
  identifierUtilisateur: async (jeton) =>
    COMPTES[jeton]
      ? {
          ...COMPTES[jeton],
          actif: true,
          succes: true,
          message: "ok",
          code: "OK",
        }
      : { succes: false, message: "jeton invalide", code: "NON_AUTORISE" },
  verifierEtudiant: async () => ({ succes: true, message: "ok", code: "OK" }),
};

const chargerOriginal = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "sequelize") {
    const sequelizeModule = chargerOriginal.call(this, request, parent, isMain);
    return { ...sequelizeModule, Op };
  }
  if (request === "../models") return { Etudiant: FauxEtudiant };
  if (request === "./authClient") return fauxAuthClient;
  return chargerOriginal.call(this, request, parent, isMain);
};

const ctrl = require("../controllers/etudiantController");
Module._load = chargerOriginal; // les faux modules ne servent que pendant le chargement du contrôleur

// ---------- Données de test ----------

const ETU1 = "jeton-etu-1";
const ETU2 = "jeton-etu-2";
const ADMIN = "jeton-admin";

const PROFIL = {
  numeroEtudiant: "ETU2024001",
  dateNaissance: "2003-05-14",
  niveau: "3",
  filiere: "SI",
  specialite: "Génie Logiciel et Systèmes d'Information (GLSI)",
};

test.beforeEach(() => BDD.clear());

// ---------- Tests ----------

test("création : statut forcé à NON_RENSEIGNE, identité prise du jeton", async () => {
  const r = await ctrl.creerEtudiant({ jeton: ETU1, ...PROFIL });
  assert.equal(r.success, true);
  assert.equal(r.etudiant.idUtilisateur, 1);
  assert.equal(r.etudiant.statutAcademique, "NON_RENSEIGNE");
  assert.equal(r.etudiant.dateNaissance, "2003-05-14");

  const doublon = await ctrl.creerEtudiant({ jeton: ETU1, ...PROFIL });
  assert.equal(doublon.code, "DONNEES_INVALIDES");

  const admin = await ctrl.creerEtudiant({ jeton: ADMIN, ...PROFIL });
  assert.equal(admin.code, "NON_AUTORISE");
});

test("numéro étudiant déjà pris par un autre compte : refusé à la création et à la modification", async () => {
  await ctrl.creerEtudiant({ jeton: ETU1, ...PROFIL });

  const creation = await ctrl.creerEtudiant({
    jeton: ETU2,
    numeroEtudiant: PROFIL.numeroEtudiant,
  });
  assert.equal(creation.code, "DONNEES_INVALIDES");
  assert.equal(BDD.has(2), false);

  await ctrl.creerEtudiant({ jeton: ETU2 });
  const modif = await ctrl.modifierEtudiant({
    jeton: ETU2,
    numeroEtudiant: PROFIL.numeroEtudiant,
  });
  assert.equal(modif.code, "DONNEES_INVALIDES");
  assert.equal(BDD.get(2).numeroEtudiant, null);

  // Son propre numéro n'est pas un doublon.
  const memeCompte = await ctrl.modifierEtudiant({
    jeton: ETU1,
    numeroEtudiant: PROFIL.numeroEtudiant,
  });
  assert.equal(memeCompte.success, true);
});

test("un étudiant ne peut jamais fixer statutAcademique, motifRefus, actif, idUtilisateur", async () => {
  const interdits = {
    statutAcademique: "APPROUVE",
    motifRefus: "x",
    actif: false,
    idUtilisateur: "2",
  };
  for (const [champ, valeur] of Object.entries(interdits)) {
    const r = await ctrl.creerEtudiant({
      jeton: ETU1,
      ...PROFIL,
      [champ]: valeur,
    });
    assert.equal(r.code, "NON_AUTORISE", `création avec ${champ}`);
  }
  assert.equal(BDD.size, 0);

  await ctrl.creerEtudiant({ jeton: ETU1, ...PROFIL });
  for (const [champ, valeur] of Object.entries(interdits)) {
    const r = await ctrl.modifierEtudiant({
      jeton: ETU1,
      niveau: "2",
      [champ]: valeur,
    });
    assert.equal(r.code, "NON_AUTORISE", `modification avec ${champ}`);
  }
  assert.equal(BDD.get(1).niveau, "3");
  assert.equal(BDD.get(1).statutAcademique, "NON_RENSEIGNE");
});

test("soumission : profil incomplet refusé, profil complet -> EN_ATTENTE", async () => {
  await ctrl.creerEtudiant({ jeton: ETU1, niveau: "3" });

  const incomplet = await ctrl.soumettreProfil({ jeton: ETU1 });
  assert.equal(incomplet.code, "DONNEES_INVALIDES");
  assert.equal(BDD.get(1).statutAcademique, "NON_RENSEIGNE");

  const modif = await ctrl.modifierEtudiant({ jeton: ETU1, ...PROFIL });
  assert.equal(modif.success, true);

  const soumis = await ctrl.soumettreProfil({ jeton: ETU1 });
  assert.equal(soumis.success, true);
  assert.equal(soumis.etudiant.statutAcademique, "EN_ATTENTE");

  const admin = await ctrl.soumettreProfil({ jeton: ADMIN });
  assert.equal(admin.code, "NON_AUTORISE");
});

test("valeurs invalides et incohérentes refusées avant d'être enregistrées", async () => {
  const mauvaise = await ctrl.creerEtudiant({
    jeton: ETU1,
    niveau: "9",
    dateNaissance: "2999-01-01",
  });
  assert.equal(mauvaise.code, "DONNEES_INVALIDES");
  assert.equal(BDD.size, 0);

  // Filière MPGM (master) incompatible avec le niveau 3 : détectée à la soumission.
  await ctrl.creerEtudiant({
    jeton: ETU1,
    ...PROFIL,
    filiere: "MPGM",
    specialite: "Nanomatériaux",
  });
  const r = await ctrl.soumettreProfil({ jeton: ETU1 });
  assert.equal(r.code, "DONNEES_INVALIDES");
  assert.equal(BDD.get(1).statutAcademique, "NON_RENSEIGNE");
});

test("EN_ATTENTE non modifiable ; un étudiant ne peut pas agir sur le profil d'un autre", async () => {
  await ctrl.creerEtudiant({ jeton: ETU1, ...PROFIL });
  await ctrl.soumettreProfil({ jeton: ETU1 });

  const modif = await ctrl.modifierEtudiant({ jeton: ETU1, niveau: "2" });
  assert.equal(modif.code, "NON_AUTORISE");
  assert.equal(BDD.get(1).niveau, "3");

  await ctrl.creerEtudiant({ jeton: ETU2 });
  const autre = await ctrl.modifierEtudiant({
    jeton: ETU2,
    idUtilisateur: "1",
    niveau: "2",
  });
  assert.equal(autre.code, "NON_AUTORISE");
  assert.equal(BDD.get(1).niveau, "3");
});

test("traiterProfil : admin uniquement, profil EN_ATTENTE uniquement, décision valide", async () => {
  await ctrl.creerEtudiant({ jeton: ETU1, ...PROFIL });

  const parEtudiant = await ctrl.traiterProfil({
    jeton: ETU1,
    idUtilisateur: "1",
    decision: "APPROUVE",
  });
  assert.equal(parEtudiant.code, "NON_AUTORISE");

  const pasEnAttente = await ctrl.traiterProfil({
    jeton: ADMIN,
    idUtilisateur: "1",
    decision: "APPROUVE",
  });
  assert.equal(pasEnAttente.code, "DONNEES_INVALIDES");
  assert.equal(BDD.get(1).statutAcademique, "NON_RENSEIGNE");

  await ctrl.soumettreProfil({ jeton: ETU1 });
  const decisionInvalide = await ctrl.traiterProfil({
    jeton: ADMIN,
    idUtilisateur: "1",
    decision: "PEUT-ETRE",
  });
  assert.equal(decisionInvalide.code, "DONNEES_INVALIDES");
  assert.equal(BDD.get(1).statutAcademique, "EN_ATTENTE");
});

test("cycle complet : refus avec motif, correction, nouvelle soumission, approbation", async () => {
  await ctrl.creerEtudiant({ jeton: ETU1, ...PROFIL });
  await ctrl.soumettreProfil({ jeton: ETU1 });

  for (const motifRefus of [undefined, "", "   "]) {
    const sansMotif = await ctrl.traiterProfil({
      jeton: ADMIN,
      idUtilisateur: "1",
      decision: "REFUSE",
      motifRefus,
    });
    assert.equal(sansMotif.code, "DONNEES_INVALIDES");
    assert.equal(BDD.get(1).statutAcademique, "EN_ATTENTE");
  }

  const refus = await ctrl.traiterProfil({
    jeton: ADMIN,
    idUtilisateur: "1",
    decision: "REFUSE",
    motifRefus: "Date de naissance incorrecte",
  });
  assert.equal(refus.success, true);
  assert.equal(BDD.get(1).statutAcademique, "REFUSE");
  assert.equal(BDD.get(1).motifRefus, "Date de naissance incorrecte");

  const correction = await ctrl.modifierEtudiant({
    jeton: ETU1,
    dateNaissance: "2003-05-15",
  });
  assert.equal(correction.success, true);
  assert.equal(BDD.get(1).statutAcademique, "REFUSE");
  assert.equal(BDD.get(1).motifRefus, "Date de naissance incorrecte"); // conservé jusqu'à la resoumission

  const resoumis = await ctrl.soumettreProfil({ jeton: ETU1 });
  assert.equal(resoumis.etudiant.statutAcademique, "EN_ATTENTE");
  assert.equal(resoumis.etudiant.motifRefus, "");
  assert.equal(BDD.get(1).motifRefus, null);

  const approuve = await ctrl.traiterProfil({
    jeton: ADMIN,
    idUtilisateur: "1",
    decision: "APPROUVE",
    motifRefus: "ignoré",
  });
  assert.equal(approuve.success, true);
  assert.equal(BDD.get(1).statutAcademique, "APPROUVE");
  assert.equal(BDD.get(1).motifRefus, null);

  const modif = await ctrl.modifierEtudiant({ jeton: ETU1, niveau: "2" });
  assert.equal(modif.code, "NON_AUTORISE");
  const soumission = await ctrl.soumettreProfil({ jeton: ETU1 });
  assert.equal(soumission.code, "NON_AUTORISE");
});

test("l'admin conserve la correction académique et la réactivation", async () => {
  await ctrl.creerEtudiant({ jeton: ETU1, ...PROFIL });
  BDD.get(1).actif = false;

  const r = await ctrl.modifierEtudiant({
    jeton: ADMIN,
    idUtilisateur: "1",
    reactiver: true,
    niveau: "2",
  });
  assert.equal(r.success, true);
  assert.equal(BDD.get(1).actif, true);
  assert.equal(BDD.get(1).niveau, "2");
  assert.equal(BDD.get(1).statutAcademique, "NON_RENSEIGNE");
});
