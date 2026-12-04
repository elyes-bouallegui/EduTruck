// Authentification / autorisation déléguées à l'Authentication Service (SOAP).
//
// Règles :
//  - le rôle et l'état du compte viennent TOUJOURS de la réponse de l'Authentication
//    Service, jamais du jeton ni d'un identifiant fourni par l'appelant ;
//  - fail closed : service indisponible, réponse invalide ou inattendue => accès refusé.

const authClient = require("./authClient");
const { parseId } = require("../utils/validators");

const CODES = Object.freeze({
  OK: "OK",
  NON_AUTORISE: "NON_AUTORISE",
  INACTIF: "INACTIF",
  INTROUVABLE: "INTROUVABLE",
  DONNEES_INVALIDES: "DONNEES_INVALIDES",
  ERREUR: "ERREUR",
});

const ROLES = Object.freeze({
  ADMIN: "admin",
  ETUDIANT: "etudiant",
  ENSEIGNANT: "enseignant",
});

const KNOWN_ROLES = Object.values(ROLES);
const KNOWN_CODES = Object.values(CODES);

const MSG_INDISPONIBLE =
  "Service d'authentification indisponible ou réponse invalide.";

const echec = (code, message) => ({ ok: false, code, message });

const reponseBienFormee = (r) =>
  r !== null &&
  typeof r === "object" &&
  typeof r.succes === "boolean" &&
  typeof r.code === "string" &&
  KNOWN_CODES.includes(r.code);

// Identifie l'appelant. Retourne { ok: true, user: { idUtilisateur, role } }
// ou { ok: false, code, message }.
const authenticate = async (jeton) => {
  let r;
  try {
    r = await authClient.identifierUtilisateur(jeton);
  } catch (error) {
    console.error("Auth identifierUtilisateur error:", error.message);
    return echec(CODES.ERREUR, MSG_INDISPONIBLE);
  }

  if (!reponseBienFormee(r)) {
    console.error("Auth identifierUtilisateur: réponse inattendue.");
    return echec(CODES.ERREUR, MSG_INDISPONIBLE);
  }

  if (r.succes === true) {
    const id = parseId(r.idUtilisateur);
    if (
      r.code !== CODES.OK ||
      r.actif !== true ||
      id === null ||
      !KNOWN_ROLES.includes(r.role)
    ) {
      console.error("Auth identifierUtilisateur: réponse incohérente.");
      return echec(CODES.ERREUR, MSG_INDISPONIBLE);
    }
    return { ok: true, user: { idUtilisateur: id, role: r.role } };
  }

  switch (r.code) {
    case CODES.INACTIF:
      return echec(CODES.INACTIF, "Compte désactivé.");
    case CODES.NON_AUTORISE:
    case CODES.INTROUVABLE:
    case CODES.DONNEES_INVALIDES:
      return echec(CODES.NON_AUTORISE, "Non autorisé : jeton invalide ou expiré.");
    default: // ERREUR, ou OK avec succes=false (incohérent)
      return echec(CODES.ERREUR, MSG_INDISPONIBLE);
  }
};

// Authentifie puis exige l'un des rôles donnés.
const authenticateWithRole = async (jeton, allowedRoles) => {
  const auth = await authenticate(jeton);
  if (!auth.ok) return auth;
  if (!allowedRoles.includes(auth.user.role)) {
    return echec(CODES.NON_AUTORISE, "Accès refusé : droits insuffisants.");
  }
  return auth;
};

// Vérifie auprès de l'Authentication Service que le compte cible existe, a le rôle
// « etudiant » et est actif. Seule la réponse { succes: true, code: "OK" } autorise.
const verifierCompteEtudiant = async (jeton, idUtilisateur) => {
  let r;
  try {
    r = await authClient.verifierEtudiant(jeton, idUtilisateur);
  } catch (error) {
    console.error("Auth verifierEtudiant error:", error.message);
    return echec(CODES.ERREUR, MSG_INDISPONIBLE);
  }

  if (!reponseBienFormee(r)) {
    console.error("Auth verifierEtudiant: réponse inattendue.");
    return echec(CODES.ERREUR, MSG_INDISPONIBLE);
  }

  if (r.succes === true) {
    return r.code === CODES.OK
      ? { ok: true }
      : echec(CODES.ERREUR, MSG_INDISPONIBLE);
  }

  switch (r.code) {
    case CODES.INTROUVABLE:
      return echec(
        CODES.INTROUVABLE,
        "Aucun compte étudiant correspondant dans le service d'authentification.",
      );
    case CODES.INACTIF:
      return echec(CODES.INACTIF, "Le compte étudiant est désactivé.");
    case CODES.DONNEES_INVALIDES:
      return echec(CODES.DONNEES_INVALIDES, "Identifiant utilisateur invalide.");
    case CODES.NON_AUTORISE:
      return echec(CODES.NON_AUTORISE, "Non autorisé : accès administrateur requis.");
    default:
      return echec(CODES.ERREUR, MSG_INDISPONIBLE);
  }
};

module.exports = {
  CODES,
  ROLES,
  authenticate,
  authenticateWithRole,
  verifierCompteEtudiant,
};
