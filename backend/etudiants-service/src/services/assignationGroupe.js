// Automatic academic group assignment.
//
// Business rules (see project specification):
//   1. Assignment key = niveau + filiere + specialite (each specialty has its own
//      independent group sequence).
//   2. A group holds at most CAPACITE_MAX_GROUPE active students.
//   3. The first group with available capacity is reused.
//   4. If every existing group is full, the next group is created:
//      "Groupe 1", "Groupe 2", "Groupe 3", ...
//   5. A group never exceeds CAPACITE_MAX_GROUPE students.
//   6. Capacity is counted over ALL active students regardless of academic status
//      (NON_RENSEIGNE, EN_ATTENTE, APPROUVE, REFUSE) — reserves capacity consistently.
//   7. If a student already has a group, no automatic (re)assignment happens.
//   8. Rejected students correcting their profile keep their existing group.
//   9. Concurrency-safe: simultaneous registrations for the same specialty never
//      overflow a group. Uses a PostgreSQL transaction-scoped advisory lock keyed
//      on the specialty, so assignments for different specialties run in parallel
//      while assignments for the same specialty are serialized.
//
// This module is internal to etudiants-service. It does NOT expose a SOAP operation;
// it is called by creerEtudiant and soumettreProfil inside their transactions.

const { Op } = require("sequelize");
const sequelize = require("../config/config");

const CAPACITE_MAX_GROUPE = 50;
const PREFIXE_GROUPE = "Groupe ";

// FNV-1a 32-bit hash → deterministic advisory-lock key per specialty.
// Collisions only cause unnecessary serialization (correctness is preserved).
const cleAdvisoire = (niveau, filiere, specialite) => {
  const str = `${niveau}|${filiere}|${specialite}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0; // unsigned 32-bit
};

// Extracts the trailing integer from a group name ("Groupe 12" → 12, "Groupe 1" → 1).
// Returns 0 if no trailing digits are found.
const numeroGroupe = (nomGroupe) => {
  if (typeof nomGroupe !== "string") return 0;
  const match = nomGroupe.match(/(\d+)\s*$/);
  return match ? parseInt(match[1], 10) : 0;
};

// Maximum group-name length (Etudiant.groupe is VARCHAR(10)).
// "Groupe " = 7 chars + up to 3 digits = 10 chars. Supports up to Groupe 999
// (49 950 students per specialty at 50/group — well beyond university needs).
const LONGUEUR_MAX_GROUPE = 10;

// Formats a group number into a group name.
// Throws if the name exceeds the VARCHAR(10) column limit.
const nomGroupe = (numero) => {
  const nom = `${PREFIXE_GROUPE}${numero}`;
  if (nom.length > LONGUEUR_MAX_GROUPE) {
    throw new Error(
      `Le nom de groupe "${nom}" dépasse la limite VARCHAR(${LONGUEUR_MAX_GROUPE}). ` +
        `Le numéro maximal supporté est 999.`,
    );
  }
  return nom;
};

// Compte le nombre d'étudiants actifs par groupe pour une spécialité donnée.
// Compte TOUS les statuts académiques (Rule 6) : NON_RENSEIGNE, EN_ATTENTE,
// APPROUVE, REFUSE — tant que l'étudiant est actif.
// Retourne un tableau { groupe, nombre } trié par NUMÉRO de groupe ascendant
// (Groupe 2 avant Groupe 10), pas par ordre lexicographique.
const compterGroupes = async (niveau, filiere, specialite, transaction) => {
  const { Etudiant } = require("../models");
  const groupes = await Etudiant.findAll({
    attributes: [
      "groupe",
      [sequelize.fn("COUNT", sequelize.col("idUtilisateur")), "nombre"],
    ],
    where: {
      niveau,
      filiere,
      specialite,
      actif: true,
      [Op.and]: [{ groupe: { [Op.ne]: null } }, { groupe: { [Op.ne]: "" } }],
    },
    group: ["groupe"],
    raw: true,
    transaction,
  });
  // Tri en JavaScript par numéro de groupe (et non par ordre lexicographique)
  // pour garantir Groupe 2 avant Groupe 10.
  return groupes.sort(
    (a, b) => numeroGroupe(a.groupe) - numeroGroupe(b.groupe),
  );
};

// Retourne tous les noms de groupes distincts pour la spécialité, indépendamment
// du statut actif. Sert à calculer le numéro maximal déjà utilisé (un groupe dont
// tous les étudiants ont été désactivés ne doit pas être recréé par erreur).
// Utilise GROUP BY (plus fiable que SELECT DISTINCT via sequelize.fn).
const groupesDistants = async (niveau, filiere, specialite, transaction) => {
  const { Etudiant } = require("../models");
  return Etudiant.findAll({
    attributes: ["groupe"],
    where: {
      niveau,
      filiere,
      specialite,
      [Op.and]: [{ groupe: { [Op.ne]: null } }, { groupe: { [Op.ne]: "" } }],
    },
    group: ["groupe"],
    raw: true,
    transaction,
  });
};

// Assigne un groupe à un étudiant pour la spécialité (niveau, filiere, specialite).
//
// DOIT être appelée à l'intérieur d'une transaction Sequelize (le verrou advisory
// est relâché au COMMIT / ROLLBACK). La transaction doit également contenir le
// save/create de l'étudiant, afin que l'affectation et l'inscription de l'étudiant
// soient atomiques.
//
// Retourne le nom du groupe assigné.
const assignerGroupe = async (niveau, filiere, specialite, transaction) => {
  if (!transaction) {
    throw new Error(
      "assignerGroupe must be called inside a Sequelize transaction.",
    );
  }

  // 1. Acquérir le verrou advisory transactionnel pour la spécialité.
  //    Sérialise les affectations concurrentes pour la MÊME spécialité.
  //    Les spécialités différentes ont des clés différentes → parallélisme.
  const cle = cleAdvisoire(niveau, filiere, specialite);
  await sequelize.query("SELECT pg_advisory_xact_lock(:cle)", {
    replacements: { cle },
    transaction,
  });

  // 2. Compter les étudiants actifs par groupe existant pour cette spécialité.
  const groupes = await compterGroupes(
    niveau,
    filiere,
    specialite,
    transaction,
  );

  // 3. Premier groupe avec capacité disponible (< 50).
  for (const g of groupes) {
    if (Number(g.nombre) < CAPACITE_MAX_GROUPE) {
      return g.groupe;
    }
  }

  // 4. Tous les groupes existants sont pleins (ou aucun n'existe).
  //    Créer le groupe suivant : numéro maximal + 1.
  //    On prend en compte TOUS les groupes (même ceux sans étudiant actif)
  //    pour ne jamais recréer un nom de groupe déjà utilisé.
  const tous = await groupesDistants(niveau, filiere, specialite, transaction);
  const maxNumero = tous.reduce(
    (max, g) => Math.max(max, numeroGroupe(g.groupe)),
    0,
  );

  return nomGroupe(maxNumero + 1);
};

module.exports = {
  CAPACITE_MAX_GROUPE,
  PREFIXE_GROUPE,
  LONGUEUR_MAX_GROUPE,
  cleAdvisoire,
  numeroGroupe,
  nomGroupe,
  assignerGroupe,
  compterGroupes,
  groupesDistants,
};
