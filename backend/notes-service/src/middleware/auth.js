// src/middleware/auth.js
//
// Authentification / autorisation déléguées à l'Authentication Service (SOAP).
//
// This service NEVER verifies tokens locally: no jsonwebtoken dependency,
// no JWT_SECRET. Every check is delegated to authentication-service via
// authClient.identifierUtilisateur / authClient.verifierAdmin.
//
// Rules:
//  - the role and account state always come from the authentication-service
//    response, never from the token;
//  - fail closed: service unavailable, invalid or unexpected response =>
//    access denied.
//
// Each helper returns either the caller's identity
//   { idUtilisateur, role }   (requireAnyUser, requireEnseignantOrAdmin)
//   { idUtilisateur }         (requireEnseignant)
// or a ready-to-send failure payload
//   { success: false, message }.

const authClient = require("../services/authClient");

const MSG_INDISPONIBLE =
  "Authentication service unavailable. Please try again later.";

const MSG_UNAUTHORIZED =
  "Unauthorized: valid authentication token required.";

// Identify the caller via authentication-service.
// Returns { idUtilisateur, role } or { success: false, message }.
const identifyCaller = async (jeton) => {
  let r;
  try {
    r = await authClient.identifierUtilisateur(jeton);
  } catch (error) {
    console.error("Auth identifierUtilisateur error:", error.message);
    return { success: false, message: MSG_INDISPONIBLE };
  }

  // authentication-service uses the French flag `succes`.
  if (
    r === null ||
    typeof r !== "object" ||
    typeof r.succes !== "boolean" ||
    typeof r.code !== "string"
  ) {
    console.error("Auth identifierUtilisateur: unexpected response shape.");
    return { success: false, message: MSG_INDISPONIBLE };
  }

  if (r.succes !== true || r.code !== "OK") {
    if (r.code === "INACTIF") {
      return { success: false, message: "Account disabled." };
    }
    return { success: false, message: MSG_UNAUTHORIZED };
  }

  const id = Number(r.idUtilisateur);
  if (!Number.isInteger(id) || id <= 0 || r.actif !== true) {
    console.error("Auth identifierUtilisateur: incoherent success response.");
    return { success: false, message: MSG_INDISPONIBLE };
  }

  return { idUtilisateur: id, role: r.role };
};

// Admin only (cross-verified via auth-service).
// Returns null when allowed, or { success: false, message }.
const requireAdmin = async (jeton) => {
  try {
    const result = await authClient.verifierAdmin(jeton);

    if (!result?.succes) {
      return {
        success: false,
        message:
          result?.message || "Unauthorized: administrator access required.",
      };
    }
    return null;
  } catch (error) {
    console.error("Auth service unreachable:", error);
    return { success: false, message: MSG_INDISPONIBLE };
  }
};

// Teacher only. Returns { idUtilisateur } or failure payload.
const requireEnseignant = async (jeton) => {
  const caller = await identifyCaller(jeton);
  if (caller.success === false) return caller;
  if (caller.role !== "enseignant") {
    return {
      success: false,
      message: "Unauthorized: teacher access required.",
    };
  }
  return { idUtilisateur: caller.idUtilisateur };
};

// Teacher or admin. Returns { idUtilisateur, role } or failure payload.
const requireEnseignantOrAdmin = async (jeton) => {
  const caller = await identifyCaller(jeton);
  if (caller.success === false) return caller;

  if (caller.role === "enseignant") {
    return { idUtilisateur: caller.idUtilisateur, role: "enseignant" };
  }

  if (caller.role === "admin") {
    // Re-verify admin via auth-service (fail-closed).
    const denied = await requireAdmin(jeton);
    if (denied) return denied;
    return { idUtilisateur: caller.idUtilisateur, role: "admin" };
  }

  return {
    success: false,
    message: "Unauthorized: teacher or admin access required.",
  };
};

// Any authenticated user. Returns { idUtilisateur, role } or failure payload.
const requireAnyUser = async (jeton) => {
  const caller = await identifyCaller(jeton);
  if (caller.success === false) return caller;
  return { idUtilisateur: caller.idUtilisateur, role: caller.role };
};

module.exports = {
  requireAdmin,
  requireEnseignant,
  requireEnseignantOrAdmin,
  requireAnyUser,
};
