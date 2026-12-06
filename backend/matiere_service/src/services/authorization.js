// Authentification / autorisation déléguées à l'Authentication Service (SOAP).
//
// Règles :
//  - le rôle et l'état du compte viennent TOUJOURS de la réponse de
//    l'Authentication Service, jamais du jeton ni d'un identifiant fourni
//    par l'appelant ;
//  - fail closed : service indisponible, réponse invalide ou inattendue
//    => accès refusé.
//
// This mirrors the etudiants-service authorization.js pattern so both
// services share the same auth-delegation contract.

const authClient = require("./authClient");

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
  "Authentication service unavailable or returned an invalid response.";

const echec = (message) => ({ ok: false, message });

const reponseBienFormee = (r) =>
  r !== null &&
  typeof r === "object" &&
  typeof r.succes === "boolean" &&
  typeof r.code === "string" &&
  KNOWN_CODES.includes(r.code);

// Identify the caller. Returns { ok: true, user: { idUtilisateur, role } }
// or { ok: false, message }.
const authenticate = async (jeton) => {
  let r;
  try {
    r = await authClient.identifierUtilisateur(jeton);
  } catch (error) {
    console.error("Auth identifierUtilisateur error:", error.message);
    return echec(MSG_INDISPONIBLE);
  }

  if (!reponseBienFormee(r)) {
    console.error("Auth identifierUtilisateur: unexpected response shape.");
    return echec(MSG_INDISPONIBLE);
  }

  if (r.succes === true) {
    const id = Number(r.idUtilisateur);
    if (
      r.code !== CODES.OK ||
      r.actif !== true ||
      !Number.isInteger(id) ||
      id <= 0 ||
      !KNOWN_ROLES.includes(r.role)
    ) {
      console.error("Auth identifierUtilisateur: incoherent success response.");
      return echec(MSG_INDISPONIBLE);
    }
    return { ok: true, user: { idUtilisateur: id, role: r.role } };
  }

  // succes === false: map the auth-service code to a local message.
  switch (r.code) {
    case CODES.INACTIF:
      return echec("Account disabled.");
    case CODES.NON_AUTORISE:
    case CODES.INTROUVABLE:
    case CODES.DONNEES_INVALIDES:
      return echec("Unauthorized: invalid or expired token.");
    default: // ERREUR, or OK with succes=false (incoherent)
      return echec(MSG_INDISPONIBLE);
  }
};

// Authenticate then require one of the given roles.
const authenticateWithRole = async (jeton, allowedRoles) => {
  const auth = await authenticate(jeton);
  if (!auth.ok) return auth;
  if (!allowedRoles.includes(auth.user.role)) {
    return echec("Access denied: insufficient permissions.");
  }
  return auth;
};

module.exports = {
  CODES,
  ROLES,
  authenticate,
  authenticateWithRole,
};
