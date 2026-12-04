const fs = require("fs");
const path = require("path");
const soap = require("soap");

const evaluationController = require("../controllers/EvaluationController");
const noteController = require("../controllers/NoteController");
const statistiqueController = require("../controllers/StatistiqueController");

// ─── Load and clean the WSDL ─────────────────────────────────────────

const wsdlPath = path.join(__dirname, "notes.wsdl");

if (!fs.existsSync(wsdlPath)) {
  throw new Error(`WSDL file not found: ${wsdlPath}`);
}

const wsdlXml = fs
  .readFileSync(wsdlPath, "utf8")
  .replace(/^\uFEFF/, "")
  .trimStart();

const services = {
  NoteService: {
    NoteServicePort: {
      // ── Evaluation CRUD ──
      creerEvaluation: async (args) =>
        evaluationController.creerEvaluation(args),

      listerEvaluations: async (args) =>
        evaluationController.listerEvaluations(args),

      obtenirEvaluationParId: async (args) =>
        evaluationController.obtenirEvaluationParId(args),

      modifierEvaluation: async (args) =>
        evaluationController.modifierEvaluation(args),

      supprimerEvaluation: async (args) =>
        evaluationController.supprimerEvaluation(args),

      // ── Note CRUD ──
      saisirNote: async (args) => noteController.saisirNote(args),

      saisirNotesEnMasse: async (args) =>
        noteController.saisirNotesEnMasse(args),

      modifierNote: async (args) => noteController.modifierNote(args),

      obtenirNotesParEvaluation: async (args) =>
        noteController.obtenirNotesParEvaluation(args),

      obtenirNotesParEtudiant: async (args) =>
        noteController.obtenirNotesParEtudiant(args),

      supprimerNote: async (args) => noteController.supprimerNote(args),

      // ── Statistiques ──
      calculerMoyenneEtudiant: async (args) =>
        statistiqueController.calculerMoyenneEtudiant(args),

      calculerMoyenneClasse: async (args) =>
        statistiqueController.calculerMoyenneClasse(args),

      obtenirStatistiquesEvaluation: async (args) =>
        statistiqueController.obtenirStatistiquesEvaluation(args),

      obtenirStatistiquesMatiere: async (args) =>
        statistiqueController.obtenirStatistiquesMatiere(args),

      obtenirClassementEtudiants: async (args) =>
        statistiqueController.obtenirClassementEtudiants(args),
    },
  },
};

// ─── Attach to the HTTP server ───────────────────────────────────────

function attachSoapServer(server) {
  const soapServer = soap.listen(server, "/soap/notes", services, wsdlXml);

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

  console.log("SOAP WSDL loaded successfully.");
  console.log("SOAP operations: 16");
  console.log("SOAP endpoint: /soap/notes");
  console.log("WSDL available at: /soap/notes?wsdl");

  return soapServer;
}

module.exports = attachSoapServer;
