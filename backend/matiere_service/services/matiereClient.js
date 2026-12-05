// notes-service/src/services/matiereClient.js
// NOUVEAU : client SOAP de notes-service vers matiere-service (opération GetMatieresByEnseignant,
// telle que décrite dans matiere.wsdl : entrée { jeton, enseignantId }, sortie { success, message,
// matieres[{ id, ... }] }). Sert à vérifier qu'un enseignant est bien affecté à une matière.
const soap = require("soap");

const WSDL_URL =
  process.env.MATIERE_SERVICE_WSDL || "http://localhost:3004/soap/matiere?wsdl";
const TIMEOUT_MS = Number(process.env.MATIERE_SERVICE_TIMEOUT_MS) || 8000;

let clientPromise = null;
const getClient = () => {
  if (!clientPromise) {
    clientPromise = soap
      .createClientAsync(WSDL_URL, { wsdl_options: { timeout: TIMEOUT_MS } })
      .catch((error) => {
        clientPromise = null; // permet une nouvelle tentative au prochain appel
        throw error;
      });
  }
  return clientPromise;
};

// Renvoie l'ensemble des ids de matières affectées à l'enseignant. Lève une erreur si le
// service est injoignable ou refuse la requête (le contrôle d'accès échoue alors "fermé").
const getAssignedMatiereIds = async (jeton, enseignantId) => {
  const client = await getClient();
  const [result] = await client.GetMatieresByEnseignantAsync(
    { jeton, enseignantId },
    { timeout: TIMEOUT_MS },
  );
  if (!result || String(result.success) !== "true") {
    throw new Error(result?.message || "matiere-service refused the request.");
  }
  return new Set([].concat(result.matieres || []).map((m) => Number(m.id)));
};

// Contrôle d'autorisation réutilisable par les contrôleurs.
// - admin : toujours autorisé.
// - enseignant : doit être affecté à la matière (responsable, co-enseignant ou TP).
// Renvoie null si autorisé, sinon une réponse d'échec prête à être renvoyée.
const ensureTeacherAssigned = async (jeton, caller, matiereId) => {
  if (caller.role !== "enseignant") return null;
  try {
    const assigned = await getAssignedMatiereIds(jeton, caller.idUtilisateur);
    if (assigned.has(Number(matiereId))) return null;
    return {
      success: false,
      message: "Unauthorized: you are not assigned to this subject.",
    };
  } catch (error) {
    console.error("Matiere service check failed:", error.message);
    return {
      success: false,
      message: "Subject service unavailable. Please try again later.",
    };
  }
};

module.exports = { getAssignedMatiereIds, ensureTeacherAssigned };
