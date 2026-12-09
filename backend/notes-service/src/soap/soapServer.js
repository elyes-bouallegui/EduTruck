const fs = require("fs");
const path = require("path");
const soap = require("soap");

const evaluationController = require("../controllers/EvaluationController");
const noteController = require("../controllers/NoteController");
const statistiqueController = require("../controllers/StatistiqueController");
const soumissionController = require("../controllers/SoumissionController");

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
  // Workflow de soumission / validation
  "soumettreEvaluations",
  "listerSoumissions",
  "validerSoumission",
  "refuserSoumission",
  "obtenirStatutSoumission",
  "obtenirHistoriqueDecisions",
];

// Operation-aware failure payloads. Each entry contains every field required
// by the corresponding WSDL response element (minOccurs >= 1), plus optional
// fields (minOccurs="0") as zero/empty defaults so SOAP clients never receive
// a partial response. Field names and types are taken from the WSDL.
const FAILURE_PAYLOADS = {
  creerEvaluation: {
    success: false,
    message: "An internal error occurred while processing the request.",
  },
  listerEvaluations: {
    success: false,
    message: "An internal error occurred while processing the request.",
    currentPage: 1,
    totalPages: 0,
    totalItems: 0,
    evaluations: [],
  },
  obtenirEvaluationParId: {
    success: false,
    message: "An internal error occurred while processing the request.",
  },
  modifierEvaluation: {
    success: false,
    message: "An internal error occurred while processing the request.",
  },
  supprimerEvaluation: {
    success: false,
    message: "An internal error occurred while processing the request.",
  },
  saisirNote: {
    success: false,
    message: "An internal error occurred while processing the request.",
  },
  saisirNotesEnMasse: {
    success: false,
    message: "An internal error occurred while processing the request.",
    saved: 0,
    created: 0,
    updated: 0,
    notes: [],
  },
  modifierNote: {
    success: false,
    message: "An internal error occurred while processing the request.",
  },
  obtenirNotesParEvaluation: {
    success: false,
    message: "An internal error occurred while processing the request.",
    totalNotes: 0,
    gradedNotes: 0,
    notes: [],
  },
  obtenirNotesParEtudiant: {
    success: false,
    message: "An internal error occurred while processing the request.",
    etudiantId: 0,
    totalNotes: 0,
    gradedNotes: 0,
    notes: [],
  },
  supprimerNote: {
    success: false,
    message: "An internal error occurred while processing the request.",
  },
  calculerMoyenneEtudiant: {
    success: false,
    message: "An internal error occurred while processing the request.",
    etudiantId: 0,
    moyenne: null,
    totalEvaluations: 0,
    gradedEvaluations: 0,
    missingEvaluations: 0,
  },
  calculerMoyenneClasse: {
    success: false,
    message: "An internal error occurred while processing the request.",
    niveau: "",
    filiere: "",
    specialite: "",
    groupe: "",
    moyenne: null,
    totalStudents: 0,
    gradedStudents: 0,
  },
  obtenirStatistiquesEvaluation: {
    success: false,
    message: "An internal error occurred while processing the request.",
    totalStudents: 0,
    gradedStudents: 0,
    missingStudents: 0,
  },
  obtenirStatistiquesMatiere: {
    success: false,
    message: "An internal error occurred while processing the request.",
    matiereId: 0,
    totalEvaluations: 0,
    totalNotes: 0,
    overallMoyenne: null,
    evaluations: [],
  },
  obtenirClassementEtudiants: {
    success: false,
    message: "An internal error occurred while processing the request.",
    niveau: "",
    filiere: "",
    specialite: "",
    groupe: "",
    totalStudents: 0,
    rankedStudents: 0,
    classement: [],
  },
  // Workflow de soumission / validation
  soumettreEvaluations: {
    success: false,
    message: "An internal error occurred while processing the request.",
    submitted: 0,
    evaluationIds: [],
  },
  listerSoumissions: {
    success: false,
    message: "An internal error occurred while processing the request.",
    currentPage: 1,
    totalPages: 0,
    totalItems: 0,
    evaluations: [],
  },
  validerSoumission: {
    success: false,
    message: "An internal error occurred while processing the request.",
  },
  refuserSoumission: {
    success: false,
    message: "An internal error occurred while processing the request.",
  },
  obtenirStatutSoumission: {
    success: false,
    message: "An internal error occurred while processing the request.",
  },
  obtenirHistoriqueDecisions: {
    success: false,
    message: "An internal error occurred while processing the request.",
    evaluationId: 0,
    total: 0,
    historique: [],
  },
};

const handle = (operation, controllerFn) => async (args) => {
  try {
    return await controllerFn(args);
  } catch (error) {
    console.error(`SOAP ${operation} error:`, error.message);
    return { ...FAILURE_PAYLOADS[operation] };
  }
};

const services = {
  NoteService: {
    NoteServicePort: {
      // ── Evaluation CRUD ──
      creerEvaluation: handle(
        "creerEvaluation",
        evaluationController.creerEvaluation,
      ),
      listerEvaluations: handle(
        "listerEvaluations",
        evaluationController.listerEvaluations,
      ),
      obtenirEvaluationParId: handle(
        "obtenirEvaluationParId",
        evaluationController.obtenirEvaluationParId,
      ),
      modifierEvaluation: handle(
        "modifierEvaluation",
        evaluationController.modifierEvaluation,
      ),
      supprimerEvaluation: handle(
        "supprimerEvaluation",
        evaluationController.supprimerEvaluation,
      ),

      // ── Note CRUD ──
      saisirNote: handle("saisirNote", noteController.saisirNote),
      saisirNotesEnMasse: handle(
        "saisirNotesEnMasse",
        noteController.saisirNotesEnMasse,
      ),
      modifierNote: handle("modifierNote", noteController.modifierNote),
      obtenirNotesParEvaluation: handle(
        "obtenirNotesParEvaluation",
        noteController.obtenirNotesParEvaluation,
      ),
      obtenirNotesParEtudiant: handle(
        "obtenirNotesParEtudiant",
        noteController.obtenirNotesParEtudiant,
      ),
      supprimerNote: handle("supprimerNote", noteController.supprimerNote),

      // ── Statistiques ──
      calculerMoyenneEtudiant: handle(
        "calculerMoyenneEtudiant",
        statistiqueController.calculerMoyenneEtudiant,
      ),
      calculerMoyenneClasse: handle(
        "calculerMoyenneClasse",
        statistiqueController.calculerMoyenneClasse,
      ),
      obtenirStatistiquesEvaluation: handle(
        "obtenirStatistiquesEvaluation",
        statistiqueController.obtenirStatistiquesEvaluation,
      ),
      obtenirStatistiquesMatiere: handle(
        "obtenirStatistiquesMatiere",
        statistiqueController.obtenirStatistiquesMatiere,
      ),
      obtenirClassementEtudiants: handle(
        "obtenirClassementEtudiants",
        statistiqueController.obtenirClassementEtudiants,
      ),

      // ── Soumission / Validation ──
      soumettreEvaluations: handle(
        "soumettreEvaluations",
        soumissionController.soumettreEvaluations,
      ),
      listerSoumissions: handle(
        "listerSoumissions",
        soumissionController.listerSoumissions,
      ),
      validerSoumission: handle(
        "validerSoumission",
        soumissionController.validerSoumission,
      ),
      refuserSoumission: handle(
        "refuserSoumission",
        soumissionController.refuserSoumission,
      ),
      obtenirStatutSoumission: handle(
        "obtenirStatutSoumission",
        soumissionController.obtenirStatutSoumission,
      ),
      obtenirHistoriqueDecisions: handle(
        "obtenirHistoriqueDecisions",
        soumissionController.obtenirHistoriqueDecisions,
      ),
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
