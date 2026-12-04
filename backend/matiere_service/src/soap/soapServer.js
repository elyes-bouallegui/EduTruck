const soap = require("soap");
const fs = require("fs");
const path = require("path");

const matiereController = require("../controllers/matiereController");

// ─── Load and clean the WSDL ──────────────────────────────────────────

const wsdlPath = path.join(__dirname, "matiere.wsdl");

if (!fs.existsSync(wsdlPath)) {
  throw new Error(`WSDL file not found: ${wsdlPath}`);
}

const wsdlXml = fs
  .readFileSync(wsdlPath, "utf8")
  .replace(/^\uFEFF/, "")
  .trimStart();

// Every operation declared in matiere.wsdl must have a matching implementation
// here and a matching ${op}Input message in the WSDL. Checked at startup.
const REQUIRED_OPERATIONS = [
  "CreateMatiere",
  "GetMatieres",
  "AssignEnseignantToMatiere",
  "UpdateMatiere",
  "DeleteMatiere",
  "GetEnseignantsByMatiere",
  "GetMatieresByEnseignant",
  "UnassignEnseignantFromMatiere",
  "SetEnseignantSpecialites",
  "GetEnseignantSpecialites",
];

// Generic failure payload returned if a controller throws past its own catch.
// Controllers already return { success, message, ... } on every path; this
// wrapper is a last-resort safety net so no exception escapes as a SOAP fault.
const handle = (operation, controllerFn) => async (args) => {
  try {
    return await controllerFn(args);
  } catch (error) {
    console.error(`SOAP ${operation} error:`, error.message);
    return {
      success: false,
      message: "An internal error occurred while processing the request.",
    };
  }
};

const services = {
  MatiereService: {
    MatiereServicePort: {
      CreateMatiere: handle("CreateMatiere", matiereController.createMatiere),
      GetMatieres: handle("GetMatieres", matiereController.getMatieres),
      AssignEnseignantToMatiere: handle(
        "AssignEnseignantToMatiere",
        matiereController.assignEnseignantToMatiere,
      ),
      UpdateMatiere: handle("UpdateMatiere", matiereController.updateMatiere),
      DeleteMatiere: handle("DeleteMatiere", matiereController.deleteMatiere),
      GetEnseignantsByMatiere: handle(
        "GetEnseignantsByMatiere",
        matiereController.getEnseignantsByMatiere,
      ),
      GetMatieresByEnseignant: handle(
        "GetMatieresByEnseignant",
        matiereController.getMatieresByEnseignant,
      ),
      UnassignEnseignantFromMatiere: handle(
        "UnassignEnseignantFromMatiere",
        matiereController.removeEnseignantFromMatiere,
      ),
      SetEnseignantSpecialites: handle(
        "SetEnseignantSpecialites",
        matiereController.setEnseignantSpecialites,
      ),
      GetEnseignantSpecialites: handle(
        "GetEnseignantSpecialites",
        matiereController.getEnseignantSpecialites,
      ),
    },
  },
};

// ─── Attach to the HTTP server ────────────────────────────────────────

function attachSoapServer(server) {
  const soapServer = soap.listen(
    server,
    "/soap/matiere",
    services,
    wsdlXml,
    (err) => {
      if (err) {
        console.error("Failed to parse WSDL:", err);
        throw err;
      }

      const messages = Object.keys(soapServer.wsdl.definitions.messages);
      const missing = REQUIRED_OPERATIONS.filter(
        (op) => !messages.includes(`${op}Input`),
      );

      if (missing.length > 0) {
        throw new Error(
          `WSDL at ${wsdlPath} is missing operation(s): ${missing.join(", ")}. ` +
            "Update the file next to soapServer.js and restart the server.",
        );
      }

      console.log("SOAP WSDL loaded successfully.");
      console.log("SOAP operations:", REQUIRED_OPERATIONS.length);
      console.log("SOAP endpoint: /soap/matiere");
      console.log("WSDL available at: /soap/matiere?wsdl");
    },
  );

  const DEBUG_SOAP = process.env.DEBUG_SOAP === "true";

  soapServer.log = (type, data) => {
    if (type === "error") {
      console.error("[soap error]", data);
    } else if (DEBUG_SOAP && type === "replied") {
      console.log("[soap replied]", data);
    }
  };

  if (DEBUG_SOAP) {
    soapServer.on("request", (_request, methodName) => {
      console.log(`SOAP request: ${methodName}`);
    });
  }

  return soapServer;
}

module.exports = attachSoapServer;
