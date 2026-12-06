// notes-services/src/services/matiereClient.js
// SOAP client: Notes Service -> Matiere Service

const soap = require("soap");

const WSDL_URL =
  process.env.MATIERE_SERVICE_WSDL || "http://localhost:3004/soap/matiere?wsdl";

const TIMEOUT_MS = Number(process.env.MATIERE_SERVICE_TIMEOUT_MS) || 8000;

let clientPromise = null;

const getClient = async () => {
  if (!clientPromise) {
    clientPromise = soap
      .createClientAsync(WSDL_URL, {
        wsdl_options: { timeout: TIMEOUT_MS },
      })
      .catch((error) => {
        clientPromise = null;
        throw error;
      });
  }

  return clientPromise;
};

const getAssignedMatiereIds = async (jeton, enseignantId) => {
  if (!jeton) {
    throw new Error("Authentication token is required.");
  }

  const id = Number(enseignantId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("A valid enseignantId is required.");
  }

  const client = await getClient();

  const [result] = await client.GetMatieresByEnseignantAsync(
    {
      jeton,
      enseignantId: id,
    },
    {
      timeout: TIMEOUT_MS,
    },
  );

  if (!result || String(result.success) !== "true") {
    throw new Error(result?.message || "Matiere Service refused the request.");
  }

  const rawMatieres = result.matieres;

  if (rawMatieres === undefined || rawMatieres === null) {
    return new Set();
  }

  const matieres = Array.isArray(rawMatieres) ? rawMatieres : [rawMatieres];

  const ids = new Set();

  for (const matiere of matieres) {
    const matiereId = Number(matiere?.id);

    if (!Number.isInteger(matiereId) || matiereId <= 0) {
      throw new Error("Matiere Service returned an invalid subject ID.");
    }

    ids.add(matiereId);
  }

  return ids;
};

/**
 * Authorization:
 * - admin: allowed.
 * - enseignant: must be assigned to the requested subject.
 *
 * Returns null when authorized, otherwise a failure response.
 * Fails closed if Matiere Service is unavailable.
 */
const ensureTeacherAssigned = async (jeton, caller, matiereId) => {
  if (!caller || !caller.role) {
    return {
      success: false,
      message: "Invalid authenticated user.",
    };
  }

  if (caller.role === "admin") {
    return null;
  }

  if (caller.role !== "enseignant") {
    return {
      success: false,
      message: "Unauthorized.",
    };
  }

  const id = Number(matiereId);

  if (!Number.isInteger(id) || id <= 0) {
    return {
      success: false,
      message: "A valid matiereId is required.",
    };
  }

  try {
    const assignedIds = await getAssignedMatiereIds(
      jeton,
      caller.idUtilisateur,
    );

    if (assignedIds.has(id)) {
      return null;
    }

    return {
      success: false,
      message: "Unauthorized: you are not assigned to this subject.",
    };
  } catch (error) {
    console.error("Matiere Service authorization check failed:", error.message);

    return {
      success: false,
      message: "Subject service unavailable. Please try again later.",
    };
  }
};

module.exports = {
  getAssignedMatiereIds,
  ensureTeacherAssigned,
};
