const jwt = require("jsonwebtoken");
const authClient = require("../services/authClient");

// ─── Token verification ──────────────────────────────────────────────

const verifyToken = (jeton) => {
  if (typeof jeton !== "string" || !jeton.trim()) {
    throw new Error("Authentication token required.");
  }

  if (!process.env.JWT_SECRET) {
    throw new Error("Authentication configuration error.");
  }

  const payload = jwt.verify(jeton, process.env.JWT_SECRET);

  if (typeof payload.sub !== "string") {
    throw new Error("Invalid token.");
  }

  return {
    idUtilisateur: Number(payload.sub),
    role: payload.role,
  };
};

const isAuthError = (error) =>
  ["JsonWebTokenError", "TokenExpiredError"].includes(error.name) ||
  error.message === "Authentication token required." ||
  error.message === "Authentication configuration error.";

const authErrorMessage = (error, fallback) =>
  isAuthError(error)
    ? "Unauthorized: valid authentication token required."
    : fallback;

// ─── Role helpers ────────────────────────────────────────────────────
// Each returns either the caller's identity or a ready-to-send failure
// payload { success: false, message }.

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

    return {
      success: false,
      message: "Authentication service unavailable. Please try again later.",
    };
  }
};

// Teacher only (JWT-local).  Returns { idUtilisateur } or failure payload.
const requireEnseignant = (jeton) => {
  try {
    const user = verifyToken(jeton);

    if (user.role !== "enseignant") {
      return {
        success: false,
        message: "Unauthorized: teacher access required.",
      };
    }
    return { idUtilisateur: user.idUtilisateur };
  } catch (error) {
    return {
      success: false,
      message: authErrorMessage(error, "Authentication failed."),
    };
  }
};

// Student only (JWT-local).  Returns { idUtilisateur } or failure payload.
const requireEtudiant = (jeton) => {
  try {
    const user = verifyToken(jeton);

    if (user.role !== "etudiant") {
      return {
        success: false,
        message: "Unauthorized: student access required.",
      };
    }
    return { idUtilisateur: user.idUtilisateur };
  } catch (error) {
    return {
      success: false,
      message: authErrorMessage(error, "Authentication failed."),
    };
  }
};

// Teacher or admin.  Returns { idUtilisateur, role } or failure payload.
const requireEnseignantOrAdmin = async (jeton) => {
  try {
    const user = verifyToken(jeton);

    if (user.role === "enseignant") {
      return { idUtilisateur: user.idUtilisateur, role: "enseignant" };
    }

    if (user.role === "admin") {
      const denied = await requireAdmin(jeton);
      if (denied) return denied;

      return { idUtilisateur: user.idUtilisateur, role: "admin" };
    }

    return {
      success: false,
      message: "Unauthorized: teacher or admin access required.",
    };
  } catch (error) {
    return {
      success: false,
      message: authErrorMessage(error, "Authentication failed."),
    };
  }
};

// Any authenticated user.  Returns { idUtilisateur, role } or failure payload.
const requireAnyUser = (jeton) => {
  try {
    const user = verifyToken(jeton);

    return { idUtilisateur: user.idUtilisateur, role: user.role };
  } catch (error) {
    return {
      success: false,
      message: authErrorMessage(error, "Authentication failed."),
    };
  }
};

module.exports = {
  verifyToken,
  requireAdmin,
  requireEnseignant,
  requireEtudiant,
  requireEnseignantOrAdmin,
  requireAnyUser,
  authErrorMessage,
};
