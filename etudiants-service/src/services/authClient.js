// Client SOAP de l'Authentication Service (même schéma que matiere_service / notes-service).
// Ce service ne vérifie JAMAIS les jetons lui-même : aucune bibliothèque JWT, aucun secret de signature.
//
// Variables d'environnement :
//   AUTH_WSDL_URL   – défaut http://localhost:3002/soap/auth?wsdl
//   AUTH_TIMEOUT_MS – défaut 5000

const soap = require("soap");

const AUTH_WSDL_URL =
  process.env.AUTH_WSDL_URL || "http://localhost:3002/soap/auth?wsdl";

const AUTH_ENDPOINT = AUTH_WSDL_URL.replace(/\?wsdl$/i, "");

const TIMEOUT_MS = Number(process.env.AUTH_TIMEOUT_MS) || 5000;

let clientPromise = null;

const getClient = () => {
  if (!clientPromise) {
    clientPromise = soap
      .createClientAsync(
        AUTH_WSDL_URL,
        { wsdl_options: { timeout: TIMEOUT_MS } },
        AUTH_ENDPOINT,
      )
      .catch((error) => {
        clientPromise = null; // permet une nouvelle tentative au prochain appel
        throw error;
      });
  }
  return clientPromise;
};

const asToken = (jeton) => (typeof jeton === "string" ? jeton : "");

// Retourne la réponse SOAP brute { idUtilisateur, role, actif, succes, message, code }.
const identifierUtilisateur = async (jeton) => {
  const client = await getClient();
  const [result] = await client.identifierUtilisateurAsync(
    { jeton: asToken(jeton) },
    { timeout: TIMEOUT_MS },
  );
  return result;
};

// Retourne la réponse SOAP brute { succes, message, code }.
const verifierEtudiant = async (jeton, idUtilisateur) => {
  const client = await getClient();
  const [result] = await client.verifierEtudiantAsync(
    { jeton: asToken(jeton), idUtilisateur },
    { timeout: TIMEOUT_MS },
  );
  return result;
};

module.exports = { identifierUtilisateur, verifierEtudiant };
