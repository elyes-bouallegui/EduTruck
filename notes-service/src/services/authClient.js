// src/services/authClient.js
// SOAP client for authentication-service.
// Same pattern as matiere_service/src/services/authClient.js.
//
// Environment variables:
//   AUTH_WSDL_URL   – default http://localhost:3002/soap/auth?wsdl
//   AUTH_TIMEOUT_MS – default 5000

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
        clientPromise = null;
        throw error;
      });
  }
  return clientPromise;
};

// Verify that the given JWT belongs to an administrator.
// Returns the raw SOAP response object from auth-service.
const verifierAdmin = async (jeton) => {
  const client = await getClient();

  const [result] = await client.verifierAdminAsync(
    { jeton: typeof jeton === "string" ? jeton : "" },
    { timeout: TIMEOUT_MS },
  );

  return result;
};

module.exports = { verifierAdmin };
