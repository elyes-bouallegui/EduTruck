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

const verifierEnseignant = async (jeton, idUtilisateur) => {
  const client = await getClient();

  const [result] = await client.verifierEnseignantAsync(
    { jeton: typeof jeton === "string" ? jeton : "", idUtilisateur },
    { timeout: TIMEOUT_MS },
  );

  return result;
};

const verifierAdmin = async (jeton) => {
  const client = await getClient();

  const [result] = await client.verifierAdminAsync(
    { jeton: typeof jeton === "string" ? jeton : "" },
    { timeout: TIMEOUT_MS },
  );

  return result;
};

module.exports = { verifierEnseignant, verifierAdmin };
