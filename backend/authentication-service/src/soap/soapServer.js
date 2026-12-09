const fs = require("fs");
const path = require("path");
const soap = require("soap");

const authController = require("../controllers/authController");
const profileController = require("../controllers/profileController");
const userController = require("../controllers/userController");
const passwordResetController = require("../controllers/passwordResetController");
const listePriveeController = require("../controllers/listePriveeController");

// ========================
// CHARGEMENT DU WSDL
// ========================

const wsdlPath = path.join(__dirname, "authentification.wsdl");

if (!fs.existsSync(wsdlPath)) {
  throw new Error(`WSDL file not found: ${wsdlPath}`);
}

const cleanWsdlXml = fs
  .readFileSync(wsdlPath, "utf8")
  .replace(/^[\uFEFF\s]+/, "");

const REQUIRED_OPERATIONS = [
  "creerCompte",
  "seConnecter",
  "modifierRole",
  "modifierPhotoProfil",
  "consulterPhotoProfil",
  "consulterProfil",
  "changerMotDePasse",
  "motDePasseOublie",
  "reinitialiserMotDePasse",
  "creerUtilisateur",
  "listerUtilisateurs",
  "reinitialiserMotDePasseUtilisateur",
  "modifierActivation",
  "verifierEnseignant",
  "verifierAdmin",
  "identifierUtilisateur",
  "verifierEtudiant",
  "deverrouillerDonneesPrivees",
  "deverrouillerListeEnseignants",
  "modifierMotDePasseListeEtudiants",
  "modifierMotDePasseListeEnseignants",
];

// OUTIL DE GESTION DES ERREURS

const handle = (label, controllerFn, failurePayload) => (args, callback) => {
  Promise.resolve()
    .then(() => controllerFn(args))
    .then((result) => callback(null, result))
    .catch((error) => {
      console.error(`SOAP ${label} error:`, error);
      callback(null, failurePayload);
    });
};

// IMPLEMENTATION DU SERVICE SOAP

const services = {
  AuthentificationService: {
    AuthentificationPort: {
      // AUTHENTIFICATION

      creerCompte: handle(
        "creerCompte",
        (args) => authController.creerCompte(args),
        {
          succes: false,
          message: "Échec de la création du compte.",
        },
      ),

      seConnecter: handle(
        "seConnecter",
        (args) => authController.seConnecter(args),
        {
          succes: false,
          message: "Échec de la connexion.",
          jeton: "",
        },
      ),

      changerMotDePasse: handle(
        "changerMotDePasse",
        (args) => authController.changerMotDePasse(args),
        {
          succes: false,
          message: "Échec du changement de mot de passe.",
          jeton: "",
        },
      ),

      // MOT DE PASSE OUBLIÉ (public — ne nécessite pas de jeton)
      // Réponse générique identique que l'email existe ou non (anti-énumération).
      motDePasseOublie: handle(
        "motDePasseOublie",
        (args) => passwordResetController.motDePasseOublie(args),
        {
          succes: true,
          message:
            "Si un compte existe avec cette adresse, un email de réinitialisation vient d'être envoyé.",
        },
      ),

      // RÉINITIALISER MOT DE PASSE (public — utilise le token reçu par email)
      reinitialiserMotDePasse: handle(
        "reinitialiserMotDePasse",
        (args) => passwordResetController.reinitialiserMotDePasse(args),
        {
          succes: false,
          message: "Échec de la réinitialisation.",
        },
      ),

      // GESTION DES UTILISATEURS

      creerUtilisateur: handle(
        "creerUtilisateur",
        (args) => userController.creerUtilisateur(args),
        {
          succes: false,
          message: "Échec de la création.",
        },
      ),

      listerUtilisateurs: handle(
        "listerUtilisateurs",
        (args) => userController.listerUtilisateurs(args),
        {
          succes: false,
          message: "Échec de la récupération.",
          utilisateursJson: "[]",
        },
      ),

      modifierRole: handle(
        "modifierRole",
        (args) => userController.modifierRole(args),
        {
          succes: false,
          message: "Échec de la modification du rôle.",
        },
      ),

      reinitialiserMotDePasseUtilisateur: handle(
        "reinitialiserMotDePasseUtilisateur",
        (args) => userController.reinitialiserMotDePasseUtilisateur(args),
        {
          succes: false,
          message: "Action impossible.",
        },
      ),

      modifierActivation: handle(
        "modifierActivation",
        (args) => userController.modifierActivation(args),
        {
          succes: false,
          message: "Action impossible.",
        },
      ),

      // DÉVERROUILLAGE DES LISTES PRIVÉES (mots de passe dans le .env)

      deverrouillerDonneesPrivees: handle(
        "deverrouillerDonneesPrivees",
        (args) => listePriveeController.deverrouillerDonneesPrivees(args),
        {
          succes: false,
          message: "Déverrouillage impossible.",
        },
      ),

      deverrouillerListeEnseignants: handle(
        "deverrouillerListeEnseignants",
        (args) => listePriveeController.deverrouillerListeEnseignants(args),
        {
          succes: false,
          message: "Déverrouillage impossible.",
        },
      ),

      // MODIFIER LE MOT DE PASSE DES LISTES PRIVÉES (admin only)
      modifierMotDePasseListeEtudiants: handle(
        "modifierMotDePasseListeEtudiants",
        (args) => listePriveeController.modifierMotDePasseListeEtudiants(args),
        {
          succes: false,
          message: "Échec de la modification du mot de passe.",
        },
      ),

      modifierMotDePasseListeEnseignants: handle(
        "modifierMotDePasseListeEnseignants",
        (args) => listePriveeController.modifierMotDePasseListeEnseignants(args),
        {
          succes: false,
          message: "Échec de la modification du mot de passe.",
        },
      ),

      // INTÉGRATION INTER-SERVICES (appelé par matiere-service)

      verifierEnseignant: handle(
        "verifierEnseignant",
        (args) => userController.verifierEnseignant(args),
        {
          succes: false,
          message: "Vérification impossible.",
        },
      ),

      verifierAdmin: handle(
        "verifierAdmin",
        (args) => userController.verifierAdmin(args),
        {
          succes: false,
          message: "Vérification impossible.",
        },
      ),

      identifierUtilisateur: handle(
        "identifierUtilisateur",
        (args) => userController.identifierUtilisateur(args),
        {
          succes: false,
          message: "Identification impossible.",
          code: "ERREUR",
        },
      ),

      verifierEtudiant: handle(
        "verifierEtudiant",
        (args) => userController.verifierEtudiant(args),
        {
          succes: false,
          message: "Vérification impossible.",
          code: "ERREUR",
        },
      ),

      // GESTION DU PROFIL

      modifierPhotoProfil: handle(
        "modifierPhotoProfil",
        (args) => profileController.modifierPhotoProfil(args),
        {
          succes: false,
          message: "Échec de la mise à jour de la photo de profil.",
        },
      ),

      consulterPhotoProfil: handle(
        "consulterPhotoProfil",
        (args) => profileController.consulterPhotoProfil(args),
        {
          succes: false,
          message: "Échec de la récupération de la photo de profil.",
          typeMime: "",
          donneesImage: "",
        },
      ),

      consulterProfil: handle(
        "consulterProfil",
        (args) => profileController.consulterProfil(args),
        {
          succes: false,
          message: "Échec de la récupération du profil.",
        },
      ),
    },
  },
};

function attachSoapServer(server) {
  const soapServer = soap.listen(
    server,
    "/soap/auth",
    services,
    cleanWsdlXml,
    (err) => {
      if (err) {
        console.error("Failed to parse WSDL:", err);
        throw err;
      }

      const messages = Object.keys(soapServer.wsdl.definitions.messages);

      const missing = REQUIRED_OPERATIONS.filter(
        (op) => !messages.includes(`${op}Entree`),
      );

      if (missing.length > 0) {
        throw new Error(
          `WSDL at ${wsdlPath} is missing operation(s): ${missing.join(", ")}. ` +
            "Update the file next to soapServer.js and restart the server.",
        );
      }

      console.log("SOAP WSDL loaded successfully.");
      console.log("SOAP operations:", REQUIRED_OPERATIONS.length);
      console.log("SOAP endpoint: /soap/auth");
    },
  );

  const DEBUG_SOAP = process.env.DEBUG_SOAP === "true";

  soapServer.log = (type, data) => {
    if (type === "error") console.error("[soap error]", data);
    else if (DEBUG_SOAP && type === "replied")
      console.log("[soap replied]", data);
  };

  if (DEBUG_SOAP) {
    soapServer.on("request", (_request, methodName) => {
      console.log(`SOAP request: ${methodName}`);
    });
  }

  return soapServer;
}

module.exports = attachSoapServer;
