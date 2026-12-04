const { NIVEAUX, FILIERES } = require("../config/classes");

const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

// Lettres ASCII, chiffres, "-", "_" et "/" uniquement (aucun format institutionnel imposé).
const NUMERO_ETUDIANT_REGEX = /^[A-Za-z0-9_\-/]+$/;
const NUMERO_ETUDIANT_MAX = 30;

const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

const ID_MAX = 2147483647; // INTEGER PostgreSQL

const trimIfString = (value) => (typeof value === "string" ? value.trim() : value);

// Date du jour (calendrier local du serveur) au format YYYY-MM-DD.
const todayString = (now = new Date()) => {
  const y = String(now.getFullYear()).padStart(4, "0");
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

// Retourne un message d'erreur, ou null si la valeur est valide.
const erreurNumeroEtudiant = (value) => {
  if (typeof value !== "string") return "Le numéro étudiant est obligatoire.";
  const numero = value.trim();
  if (!numero) return "Le numéro étudiant est obligatoire.";
  if (numero.length > NUMERO_ETUDIANT_MAX) {
    return `Le numéro étudiant ne doit pas dépasser ${NUMERO_ETUDIANT_MAX} caractères.`;
  }
  if (!NUMERO_ETUDIANT_REGEX.test(numero)) {
    return "Le numéro étudiant ne peut contenir que des lettres, chiffres, '-', '_' et '/'.";
  }
  return null;
};

// Date réelle au format strict YYYY-MM-DD, non future.
const erreurDateInscription = (value, now = new Date()) => {
  if (typeof value !== "string") {
    return "La date d'inscription est obligatoire (format AAAA-MM-JJ).";
  }
  const match = DATE_REGEX.exec(value.trim());
  if (!match) {
    return "La date d'inscription doit respecter le format AAAA-MM-JJ.";
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    year < 1 ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return "La date d'inscription n'est pas une date valide du calendrier.";
  }
  if (value.trim() > todayString(now)) {
    return "La date d'inscription ne peut pas être dans le futur.";
  }
  return null;
};

// Valide la combinaison complète niveau + filiere + specialite (source : classes.js).
const erreurProfilAcademique = ({ niveau, filiere, specialite }) => {
  if (typeof niveau !== "string" || !NIVEAUX.includes(niveau)) {
    return `Niveau invalide (valeurs possibles : ${NIVEAUX.join(", ")}).`;
  }
  if (typeof filiere !== "string" || !hasOwn(FILIERES, filiere)) {
    return `Filière invalide (valeurs possibles : ${Object.keys(FILIERES).join(", ")}).`;
  }
  const config = FILIERES[filiere];
  if (!config.niveaux.includes(niveau)) {
    return `La filière ${filiere} n'est pas disponible pour le niveau ${niveau}.`;
  }
  if (typeof specialite !== "string" || !config.specialites.includes(specialite)) {
    return `La spécialité n'appartient pas à la filière ${filiere}.`;
  }
  return null;
};

// Entier strictement positif (nombre ou chaîne de chiffres), sinon null.
const parseId = (value) => {
  const text = typeof value === "number" ? String(value) : value;
  if (typeof text !== "string" || !/^[0-9]{1,10}$/.test(text.trim())) return null;
  const id = Number(text.trim());
  return Number.isSafeInteger(id) && id > 0 && id <= ID_MAX ? id : null;
};

// Valeur absente (omise, vide) -> true
const estAbsent = (value) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

// Booléen strict : true/false, "true"/"false", "1"/"0". Retourne undefined si invalide.
const parseBooleen = (value) => {
  if (value === true || value === "true" || value === "1" || value === 1) return true;
  if (value === false || value === "false" || value === "0" || value === 0) return false;
  return undefined;
};

module.exports = {
  NUMERO_ETUDIANT_MAX,
  trimIfString,
  todayString,
  erreurNumeroEtudiant,
  erreurDateInscription,
  erreurProfilAcademique,
  parseId,
  estAbsent,
  parseBooleen,
};
