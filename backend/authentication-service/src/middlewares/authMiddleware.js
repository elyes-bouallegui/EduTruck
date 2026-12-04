const jwt = require("jsonwebtoken");
const Utilisateur = require("../models/Utilisateur");

// 1. Verify that the token is valid
const verifyToken = (jeton) => {
  if (typeof jeton !== "string" || !jeton.trim()) {
    throw new Error("Jeton d'authentification requis.");
  }

  if (!process.env.JWT_SECRET) {
    throw new Error("Erreur de configuration de l'authentification.");
  }

  const payload = jwt.verify(jeton, process.env.JWT_SECRET);

  if (typeof payload.sub !== "string") {
    throw new Error("Jeton invalide.");
  }

  return {
    idUtilisateur: payload.sub,
  };
};

// 2. Get the user's CURRENT role from the database
const authenticateCurrentUser = async (jeton) => {
  const tokenUser = verifyToken(jeton);

  const user = await Utilisateur.findByPk(tokenUser.idUtilisateur);

  if (!user) {
    throw new Error("Utilisateur introuvable.");
  }

  return {
    idUtilisateur: String(user.idUtilisateur),
    role: user.role,
  };
};

// 3. Check whether the user has permission
const requireRole = (user, allowedRoles) => {
  if (!user || !allowedRoles.includes(user.role)) {
    throw new Error("Accès refusé.");
  }

  return user;
};

// 4. Only an admin can perform admin operations
const verifyAdminToken = async (jeton) => {
  const user = await authenticateCurrentUser(jeton);

  requireRole(user, ["admin"]);

  return user;
};

// ========================
// Codes de réponse communs aux opérations inter-services
// ========================
const CODES = Object.freeze({
  OK: "OK",
  NON_AUTORISE: "NON_AUTORISE",
  INACTIF: "INACTIF",
  INTROUVABLE: "INTROUVABLE",
  DONNEES_INVALIDES: "DONNEES_INVALIDES",
  ERREUR: "ERREUR",
});

// INTEGER PostgreSQL (clé primaire de utilisateurs)
const MAX_INT4 = 2147483647;

// Convertit un identifiant (nombre ou chaîne de chiffres) en entier > 0, sinon null.
const parseUserId = (value) => {
  const text = typeof value === "number" ? String(value) : value;
  if (typeof text !== "string" || !/^[0-9]{1,10}$/.test(text.trim())) {
    return null;
  }
  const id = Number(text.trim());
  return Number.isSafeInteger(id) && id > 0 && id <= MAX_INT4 ? id : null;
};

// 5. Identify the token holder from the DATABASE (never from the JWT role).
// Returns { code, message, user }. `user` is set whenever the account exists
// (including inactive accounts, code INACTIF). Throws only on unexpected
// errors (database down, missing JWT_SECRET, ...): callers map them to ERREUR.
const identifyCurrentUser = async (jeton) => {
  let tokenUser;

  try {
    tokenUser = verifyToken(jeton);
  } catch (error) {
    if (
      error instanceof jwt.JsonWebTokenError ||
      error.message === "Jeton d'authentification requis." ||
      error.message === "Jeton invalide."
    ) {
      return {
        code: CODES.NON_AUTORISE,
        message: "Jeton invalide, expiré ou manquant.",
        user: null,
      };
    }
    throw error;
  }

  const id = parseUserId(tokenUser.idUtilisateur);

  if (id === null) {
    return {
      code: CODES.NON_AUTORISE,
      message: "Jeton invalide.",
      user: null,
    };
  }

  const user = await Utilisateur.findByPk(id);

  if (!user) {
    return {
      code: CODES.INTROUVABLE,
      message: "Utilisateur introuvable.",
      user: null,
    };
  }

  if (user.actif !== true) {
    return { code: CODES.INACTIF, message: "Compte désactivé.", user };
  }

  return { code: CODES.OK, message: "Utilisateur identifié.", user };
};

module.exports = {
  verifyToken,
  authenticateCurrentUser,
  requireRole,
  verifyAdminToken,
  CODES,
  parseUserId,
  identifyCurrentUser,
};
