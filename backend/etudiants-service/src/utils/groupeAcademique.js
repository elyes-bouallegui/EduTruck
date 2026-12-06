// Validation of an academic group (niveau + filiere + specialite + groupe).
// Single source of truth: config/classes.js (NIVEAUX, FILIERES) and the existing
// erreurProfilAcademique rule used for student profiles. Nothing is duplicated elsewhere:
// notes-service asks this service instead of keeping its own copy of the configuration.
const { NIVEAUX, FILIERES } = require("../config/classes");
const { erreurProfilAcademique } = require("./validators");

const hasOwn = (object, key) =>
  Object.prototype.hasOwnProperty.call(object, key);

const GROUPE_MAX = 10; // Etudiant.groupe is STRING(10)

// Returns an error message, or null when the group is valid.
const erreurGroupeAcademique = ({ niveau, filiere, specialite, groupe }) => {
  const champs = { niveau, filiere, specialite, groupe };
  const absents = Object.keys(champs).filter(
    (nom) => typeof champs[nom] !== "string" || champs[nom].trim() === "",
  );
  if (absents.length > 0)
    return `Champ(s) obligatoire(s) manquant(s) : ${absents.join(", ")}.`;

  if (!NIVEAUX.includes(niveau))
    return `Niveau invalide (valeurs possibles : ${NIVEAUX.join(", ")}).`;
  if (!hasOwn(FILIERES, filiere))
    return `Filière invalide (valeurs possibles : ${Object.keys(FILIERES).join(", ")}).`;

  const config = FILIERES[filiere];
  if (!config.niveaux.includes(niveau))
    return `Le niveau ${niveau} n'existe pas pour la filière ${filiere} (niveaux : ${config.niveaux.join(", ")}).`;
  if (!config.specialites.includes(specialite))
    return `La spécialité n'existe pas pour la filière ${filiere}.`;
  if (groupe.length > GROUPE_MAX)
    return `Le groupe ne doit pas dépasser ${GROUPE_MAX} caractères.`;

  // Any additional rule applied to student profiles also applies to the group.
  return erreurProfilAcademique({ niveau, filiere, specialite }) || null;
};

module.exports = { erreurGroupeAcademique };
