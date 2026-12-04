const fs = require("fs");
const path = require("path");
const soap = require("soap");

const evaluationController = require("../controllers/EvaluationController");
const noteController = require("../controllers/NoteController");
const statistiqueController = require("../controllers/StatistiqueController");

// ─── Load and clean the WSDL ──────────────────────────────────────────

const wsdlPath = path.join(__dirname, "notes.wsdl");

if (!fs.existsSync(wsdlPath)) {
  throw new Error(`WSDL file not found: ${wsdlPath}`);
}

const wsdlXml = fs
  .readFileSync(wsdlPath, "utf8")
  .replace(/^\uFEFF/, "")
  .trimStart();

// Every operation declared in notes.wsdl must have a matching implementation
// here and a matching ${op}Input message in the WSDL. Checked at startup.
const REQUIRED_OPERATIONS = [
  "creerEvaluation",
  "listerEvaluations",
  "obtenirEvaluationParId",
  "modifierEvaluation",
  "supprimerEvaluation",
  "saisirNote",
  "saisirNotesEnMasse",
  "modifierNote",
  "obtenirNotesParEvaluation",
  "obtenirNotesParEtudiant",
  "supprimerNote",
  "calculerMoyenneEtudiant",
  "calculerMoyenneClasse",
  "obtenirStatistiquesEvaluation",
  "obtenirStatistiquesMatiere",
  "obtenirClassementEtudiants",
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
  NoteService: {
    NoteServicePort: {
      // ── Evaluation CRUD ──
      creerEvaluation: handle("creerEvaluation", evaluationController.creerEvaluation),
      listerEvaluations: handle("listerEvaluations", evaluationController.listerEvaluations),
      obtenirEvaluationParId: handle("obtenirEvaluationParId", evaluationController.obtenirEvaluationParId),
      modifierEvaluation: handle("modifierEvaluation", evaluationController.modifierEvaluation),
      supprimerEvaluation: handle("supprimerEvaluation", evaluationController.supprimerEvaluation),

      // ── Note CRUD ──
      saisirNote: handle("saisirNote", noteController.saisirNote),
      saisirNotesEnMasse: handle("saisirNotesEnMasse", noteController.saisirNotesEnMasse),
      modifierNote: handle("modifierNote", noteController.modifierNote),
      obtenirNotesParEvaluation: handle("obtenirNotesParEvaluation", noteController.obtenirNotesParEvaluation),
      obtenirNotesParEtudiant: handle("obtenirNotesParEtudiant", noteController.obtenirNotesParEtudiant),
      supprimerNote: handle("supprimerNote", noteController.supprimerNote),

      // ── Statistiques ──
      calculerMoyenneEtudiant: handle("calculerMoyenneEtudiant", statistiqueController.calculerMoyenneEtudiant),
      calculerMoyenneClasse: handle("calculerMoyenneClasse", statistiqueController.calculerMoyenneClasse),
      obtenirStatistiquesEvaluation: handle("obtenirStatistiquesEvaluation", statistiqueController.obtenirStatistiquesEvaluation),
      obtenirStatistiquesMatiere: handle("obtenirStatistiquesMatiere", statistiqueController.obtenirStatistiquesMatiere),
      obtenirClassementEtudiants: handle("obtenirClassementEtudiants", statistiqueController.obtenirClassementEtudiants),
    },
  },
};

// ─── Attach to the HTTP server ────────────────────────────────────────

function attachSoapServer(server) {
  const soapServer = soap.listen(
    server,
    "/soap/notes",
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
      console.log("SOAP endpoint: /soap/notes");
      console.log("WSDL available at: /soap/notes?wsdl");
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
