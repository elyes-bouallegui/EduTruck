// SOAP client for authentication-service.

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
        clientPromise = null; // allow a retry on the next call
        throw error;
      });
  }
  return clientPromise;
};

const asToken = (jeton) => (typeof jeton === "string" ? jeton : "");

// Identify the token holder. Returns the raw SOAP response from
// authentication-service:
//   { idUtilisateur, role, actif, succes, message, code }
// (Note: authentication-service uses the French flag `succes`.)
const identifierUtilisateur = async (jeton) => {
  const client = await getClient();

  const [result] = await client.identifierUtilisateurAsync(
    { jeton: asToken(jeton) },
    { timeout: TIMEOUT_MS },
  );

  return result;
};

// Verify that the given target user is an active teacher.
// Returns the raw SOAP response { succes, message, code }.
const verifierEnseignant = async (jeton, idUtilisateur) => {
  const client = await getClient();

  const [result] = await client.verifierEnseignantAsync(
    { jeton: asToken(jeton), idUtilisateur },
    { timeout: TIMEOUT_MS },
  );

  return result;
};

// Verify that the caller is an administrator.
// Returns the raw SOAP response { succes, message, code }.
const verifierAdmin = async (jeton) => {
  const client = await getClient();

  const [result] = await client.verifierAdminAsync(
    { jeton: asToken(jeton) },
    { timeout: TIMEOUT_MS },
  );

  return result;
};

// List users of one role (admin only). Used by scripts/auditAssignments.js to
// classify assignment rows without touching authentication_db directly.
// Returns the raw SOAP response { succes, message, utilisateursJson }.
const listerUtilisateurs = async (jeton, role) => {
  const client = await getClient();

  const [result] = await client.listerUtilisateursAsync(
    { jeton: asToken(jeton), role },
    { timeout: TIMEOUT_MS },
  );

  return result;
};

// Log in (used by scripts/auditAssignments.js when no ADMIN_JETON is supplied).
// Returns the raw SOAP response { succes, message, jeton, ... }.
const seConnecter = async (identifiant, motDePasse) => {
  const client = await getClient();

  const [result] = await client.seConnecterAsync(
    { identifiant, motDePasse },
    { timeout: TIMEOUT_MS },
  );

  return result;
};

module.exports = {
  identifierUtilisateur,
  verifierEnseignant,
  verifierAdmin,
  listerUtilisateurs,
  seConnecter,
};
