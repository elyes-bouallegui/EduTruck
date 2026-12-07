const fs = require("fs");
const path = require("path");
const soap = require("soap");

const etudiantController = require("../controllers/etudiantController");

const wsdlPath = path.join(__dirname, "etudiants.wsdl");

if (!fs.existsSync(wsdlPath)) {
  throw new Error(`WSDL file not found: ${wsdlPath}`);
}

const wsdlXml = fs.readFileSync(wsdlPath, "utf8").replace(/^[﻿\s]+/, "");

const OPERATIONS = [
  "creerEtudiant",
  "obtenirEtudiant",
  "listerEtudiants",
  "modifierEtudiant",
  "supprimerEtudiant",
  "verifierExistenceEtudiant",
  "soumettreProfil",
  "traiterProfil",
  "verifierGroupeAcademique",
  "verifierAppartenanceEtudiants",
  "listerEtudiantsParGroupe",
  "listerGroupesAcademiques",
  "GetStudentsByClass",
];

// Chaque opération configurée doit exister dans le contrôleur (échec au démarrage sinon).
const sansHandler = OPERATIONS.filter(
  (operation) => typeof etudiantController[operation] !== "function",
);

if (sansHandler.length > 0) {
  throw new Error(
    `Controller is missing handler(s): ${sansHandler.join(", ")}`,
  );
}

// Aucune exception ne doit sortir en SOAP Fault : réponse d'échec explicite (jamais d'accès accordé).
const handle = (operation) => (args, callback) => {
  Promise.resolve()
    .then(() => etudiantController[operation](args))
    .then((result) => callback(null, result))
    .catch((error) => {
      console.error(`SOAP ${operation} error:`, error.message);
      callback(null, {
        // GetStudentsByClass conserve le nom "succes" de son contrat d'origine.
        [operation === "GetStudentsByClass" ? "succes" : "success"]: false,
        message: "Erreur interne du service étudiants.",
        code: "ERREUR",
      });
    });
};

const services = {
  EtudiantsService: {
    EtudiantsServicePort: Object.fromEntries(
      OPERATIONS.map((operation) => [operation, handle(operation)]),
    ),
  },
};

const attachSoapServer = (server) => {
  const soapServer = soap.listen(
    server,
    "/soap/etudiants",
    services,
    wsdlXml,
    (err) => {
      if (err) {
        console.error("Failed to parse WSDL:", err);
        throw err;
      }

      const messages = Object.keys(soapServer.wsdl.definitions.messages);
      const missing = OPERATIONS.flatMap((op) => [
        `${op}Input`,
        `${op}Output`,
      ]).filter((message) => !messages.includes(message));

      if (missing.length > 0) {
        throw new Error(`WSDL is missing message(s): ${missing.join(", ")}`);
      }

      console.log("SOAP endpoint configured at /soap/etudiants");
      console.log("SOAP operations:", OPERATIONS.length);
    },
  );

  soapServer.log = (type, data) => {
    if (type === "error") console.error("[soap error]", data);
  };

  return soapServer;
};

module.exports = attachSoapServer;
