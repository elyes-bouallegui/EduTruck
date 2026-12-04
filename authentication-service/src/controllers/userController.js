const { Op, Sequelize } = require("sequelize");
const Utilisateur = require("../models/Utilisateur");
const {
  verifyAdminToken,
  authenticateCurrentUser,
  requireRole,
  CODES,
  parseUserId,
  identifyCurrentUser,
} = require("../middlewares/authMiddleware");

// ========================
// CHANGE USER ROLE
// ========================
const modifierRole = async (args) => {
  try {
    const { jeton, idUtilisateur, nouveauRole } = args || {};

    // 1. Validate input
    if (
      (typeof idUtilisateur !== "string" &&
        typeof idUtilisateur !== "number") ||
      !String(idUtilisateur).trim() ||
      !["etudiant", "enseignant"].includes(nouveauRole)
    ) {
      return {
        succes: false,
        message: "Identifiant utilisateur ou rôle invalide.",
      };
    }

    // 2. Verify that the requester is an admin
    await verifyAdminToken(jeton);

    // 3. Find the target user
    const user = await Utilisateur.findByPk(idUtilisateur);

    if (!user) {
      return {
        succes: false,
        message: "Utilisateur introuvable.",
      };
    }

    // 4. Never modify an admin account's role
    if (user.role === "admin") {
      return {
        succes: false,
        message: "Le rôle d'un administrateur ne peut pas être modifié.",
      };
    }

    // 5. Avoid unnecessary updates
    if (user.role === nouveauRole) {
      return {
        succes: true,
        message: "L'utilisateur a déjà ce rôle.",
      };
    }

    // 6. Update the role
    user.role = nouveauRole;
    await user.save();

    return {
      succes: true,
      message: "Rôle mis à jour.",
    };
  } catch (error) {
    console.error("Change user role error:", error);

    return {
      succes: false,
      message:
        error.name === "JsonWebTokenError" ||
        error.name === "TokenExpiredError" ||
        error.message === "Accès refusé." ||
        error.message === "Jeton d'authentification requis."
          ? "Non autorisé : accès administrateur requis."
          : "Échec de la modification du rôle.",
    };
  }
};

const crypto = require("crypto");
const bcrypt = require("bcrypt");

const genererMotDePasse = () =>
  crypto.randomBytes(9).toString("base64url") + "!1Aa";
const isTrue = (v) => String(v) === "true";
const nomAffiche = (u) =>
  [u.prenom, u.nom].filter(Boolean).join(" ") || u.nomUtilisateur;
const authMsg = (error, fallback) =>
  ["JsonWebTokenError", "TokenExpiredError"].includes(error.name) ||
  error.message === "Accès refusé." ||
  error.message === "Jeton d'authentification requis."
    ? "Non autorisé : accès administrateur requis."
    : fallback;

// Envoi d'email : à brancher (nodemailer...). Pour l'instant : jamais envoyé.
const envoyerIdentifiants = async () => false;

const creerUtilisateur = async (args) => {
  try {
    const { jeton, prenom, nom, email, departement, envoyerEmail } = args || {};
    const role = args?.role || "enseignant";
    await verifyAdminToken(jeton);

    if (!["enseignant", "etudiant"].includes(role)) {
      return { succes: false, message: "Rôle invalide." };
    }
    if (!prenom?.trim() || !nom?.trim() || !email?.trim()) {
      return { succes: false, message: "Prénom, nom et email obligatoires." };
    }

    const mail = email.trim().toLowerCase();
    const domaine = process.env.TEACHER_EMAIL_DOMAIN;
    if (domaine && !mail.endsWith("@" + domaine)) {
      return {
        succes: false,
        message: `L'email doit se terminer par @${domaine}.`,
      };
    }
    if (await Utilisateur.findOne({ where: { email: mail } })) {
      return { succes: false, message: "Email déjà utilisé." };
    }

    const motDePasseTemporaire = genererMotDePasse();
    const user = await Utilisateur.create({
      nomUtilisateur: mail, // unique car l'email est unique
      prenom: prenom.trim(),
      nom: nom.trim(),
      email: mail,
      departement: departement?.trim() || null,
      role,
      motDePasse: await bcrypt.hash(motDePasseTemporaire, 10),
      doitChangerMotDePasse: true,
    });

    const emailEnvoye = isTrue(envoyerEmail)
      ? await envoyerIdentifiants(user, motDePasseTemporaire)
      : false;

    return {
      succes: true,
      message: "Compte créé.",
      nomAffiche: nomAffiche(user),
      email: user.email,
      motDePasseTemporaire,
      emailEnvoye,
    };
  } catch (error) {
    console.error("creerUtilisateur error:", error);
    return { succes: false, message: authMsg(error, "Création impossible.") };
  }
};

const listerUtilisateurs = async (args) => {
  try {
    const { jeton, role } = args || {};
    await verifyAdminToken(jeton);

    const users = await Utilisateur.findAll({
      where: { role: role || "enseignant" },
      order: [["dateCreation", "DESC"]],
    });

    const liste = users.map((u) => ({
      idUtilisateur: u.idUtilisateur,
      nomAffiche: nomAffiche(u),
      email: u.email,
      departement: u.departement || "",
      actif: u.actif,
      doitChangerMotDePasse: u.doitChangerMotDePasse,
      dateCreation: new Date(u.dateCreation).getTime(), // ms : le front fait Number(...)
    }));

    return {
      succes: true,
      message: "OK",
      utilisateursJson: JSON.stringify(liste),
    };
  } catch (error) {
    console.error("listerUtilisateurs error:", error);
    return {
      succes: false,
      message: authMsg(error, "Échec de la récupération."),
      utilisateursJson: "[]",
    };
  }
};

const reinitialiserMotDePasseUtilisateur = async (args) => {
  try {
    const { jeton, idUtilisateur, envoyerEmail } = args || {};
    await verifyAdminToken(jeton);

    const user = await Utilisateur.findByPk(idUtilisateur);
    if (!user) return { succes: false, message: "Utilisateur introuvable." };
    if (user.role === "admin") {
      return { succes: false, message: "Impossible pour un administrateur." };
    }

    const motDePasseTemporaire = genererMotDePasse();
    user.motDePasse = await bcrypt.hash(motDePasseTemporaire, 10);
    user.doitChangerMotDePasse = true;
    await user.save();

    const emailEnvoye = isTrue(envoyerEmail)
      ? await envoyerIdentifiants(user, motDePasseTemporaire)
      : false;

    return {
      succes: true,
      message: "Mot de passe réinitialisé.",
      nomAffiche: nomAffiche(user),
      email: user.email,
      motDePasseTemporaire,
      emailEnvoye,
    };
  } catch (error) {
    console.error("reinitialiserMotDePasseUtilisateur error:", error);
    return { succes: false, message: authMsg(error, "Action impossible.") };
  }
};

const modifierActivation = async (args) => {
  try {
    const { jeton, idUtilisateur, actif } = args || {};
    const admin = await verifyAdminToken(jeton);

    const user = await Utilisateur.findByPk(idUtilisateur);
    if (!user) return { succes: false, message: "Utilisateur introuvable." };
    if (
      user.role === "admin" ||
      String(user.idUtilisateur) === admin.idUtilisateur
    ) {
      return { succes: false, message: "Impossible de modifier ce compte." };
    }

    user.actif = isTrue(actif);
    await user.save();
    return {
      succes: true,
      message: user.actif ? "Compte réactivé." : "Compte désactivé.",
    };
  } catch (error) {
    console.error("modifierActivation error:", error);
    return { succes: false, message: authMsg(error, "Action impossible.") };
  }
};

// Appelé par matiere-service : l'enseignant existe-t-il, est-il actif ?
// Réservé à un administrateur (le jeton de l'admin est transmis par matiere-service).
const verifierEnseignant = async (args) => {
  try {
    const { jeton, idUtilisateur } = args || {};
    await verifyAdminToken(jeton);

    const id = Number(idUtilisateur);
    if (!Number.isInteger(id) || id <= 0) {
      return { succes: false, message: "Identifiant utilisateur invalide." };
    }

    const user = await Utilisateur.findByPk(id);
    if (!user || user.role !== "enseignant") {
      return { succes: false, message: "Enseignant introuvable." };
    }
    if (user.actif === false) {
      return { succes: false, message: "Compte enseignant désactivé." };
    }

    return {
      succes: true,
      message: "Enseignant valide.",
      nomAffiche: nomAffiche(user),
      departement: user.departement || "",
    };
  } catch (error) {
    console.error("verifierEnseignant error:", error);
    return {
      succes: false,
      message: authMsg(error, "Vérification impossible."),
    };
  }
};

// Appelé par matiere-service avant toute opération d'écriture.
const verifierAdmin = async (args) => {
  try {
    await verifyAdminToken(args?.jeton);
    return { succes: true, message: "Administrateur valide." };
  } catch (error) {
    console.error("verifierAdmin error:", error);
    return {
      succes: false,
      message: authMsg(error, "Vérification impossible."),
    };
  }
};

// ========================
// INTÉGRATION INTER-SERVICES (appelé par etudiants-service)
// ========================

// Identifie le titulaire du jeton. Le rôle et l'état du compte sont relus en base :
// le rôle contenu dans le jeton n'est jamais utilisé.
const identifierUtilisateur = async (args) => {
  try {
    const resultat = await identifyCurrentUser(args?.jeton);
    const { user } = resultat;

    if (!user) {
      return {
        succes: false,
        message: resultat.message,
        code: resultat.code,
      };
    }

    return {
      idUtilisateur: user.idUtilisateur,
      role: user.role,
      actif: user.actif === true,
      succes: resultat.code === CODES.OK,
      message: resultat.message,
      code: resultat.code,
    };
  } catch (error) {
    console.error("identifierUtilisateur error:", error);
    return {
      succes: false,
      message: "Identification impossible.",
      code: CODES.ERREUR,
    };
  }
};

// Réservé à un administrateur actif. Les codes INTROUVABLE / INACTIF concernent
// toujours le compte CIBLE ; tout problème sur l'appelant donne NON_AUTORISE.
const verifierEtudiant = async (args) => {
  try {
    const { jeton, idUtilisateur } = args || {};

    const appelant = await identifyCurrentUser(jeton);
    if (appelant.code !== CODES.OK || appelant.user.role !== "admin") {
      return {
        succes: false,
        message: "Non autorisé : accès administrateur requis.",
        code: CODES.NON_AUTORISE,
      };
    }

    const id = parseUserId(idUtilisateur);
    if (id === null) {
      return {
        succes: false,
        message: "Identifiant utilisateur invalide.",
        code: CODES.DONNEES_INVALIDES,
      };
    }

    const cible = await Utilisateur.findByPk(id);
    // Un compte qui n'est pas un étudiant est traité comme « étudiant introuvable ».
    if (!cible || cible.role !== "etudiant") {
      return {
        succes: false,
        message: "Étudiant introuvable.",
        code: CODES.INTROUVABLE,
      };
    }

    if (cible.actif !== true) {
      return {
        succes: false,
        message: "Compte étudiant désactivé.",
        code: CODES.INACTIF,
      };
    }

    return { succes: true, message: "Étudiant valide.", code: CODES.OK };
  } catch (error) {
    console.error("verifierEtudiant error:", error);
    return {
      succes: false,
      message: "Vérification impossible.",
      code: CODES.ERREUR,
    };
  }
};

// Étudiants ACTIFS d'une classe (ex : « GL2-A »). Réservé aux administrateurs et aux enseignants
// (ils en ont besoin pour la saisie des notes). Le rôle est relu en base, pas dans le jeton.
const getStudentsByClass = async (args) => {
  try {
    const { jeton, classe } = args || {};

    const user = await authenticateCurrentUser(jeton);
    requireRole(user, ["admin", "enseignant"]);

    if (typeof classe !== "string" || !classe.trim()) {
      return {
        succes: false,
        message: "La classe est obligatoire.",
        totalEtudiants: 0,
        etudiantsJson: "[]",
      };
    }

    // Comparaison insensible à la casse et aux espaces autour (« gl2-a » = « GL2-A »)
    const valeur = classe.trim().toLowerCase();

    const etudiants = await Utilisateur.findAll({
      where: {
        role: "etudiant",
        actif: true,
        [Op.and]: [
          Sequelize.where(
            Sequelize.fn("LOWER", Sequelize.fn("TRIM", Sequelize.col("classe"))),
            valeur,
          ),
        ],
      },
      order: [
        ["nom", "ASC"],
        ["prenom", "ASC"],
        ["idUtilisateur", "ASC"],
      ],
    });

    const liste = etudiants.map((u) => ({
      idUtilisateur: u.idUtilisateur,
      nomAffiche: nomAffiche(u),
      nom: u.nom || "",
      prenom: u.prenom || "",
      email: u.email,
      classe: u.classe || "",
      actif: u.actif,
    }));

    return {
      succes: true,
      message: liste.length ? "OK" : "Aucun étudiant dans cette classe.",
      totalEtudiants: liste.length,
      etudiantsJson: JSON.stringify(liste),
    };
  } catch (error) {
    console.error("getStudentsByClass error:", error);

    const nonAutorise =
      ["JsonWebTokenError", "TokenExpiredError"].includes(error.name) ||
      error.message === "Accès refusé." ||
      error.message === "Jeton d'authentification requis." ||
      error.message === "Utilisateur introuvable.";

    return {
      succes: false,
      message: nonAutorise
        ? "Non autorisé : accès enseignant ou administrateur requis."
        : "Échec de la récupération des étudiants.",
      totalEtudiants: 0,
      etudiantsJson: "[]",
    };
  }
};

module.exports = {
  modifierRole,
  creerUtilisateur,
  listerUtilisateurs,
  reinitialiserMotDePasseUtilisateur,
  modifierActivation,
  verifierEnseignant,
  verifierAdmin,
  identifierUtilisateur,
  verifierEtudiant,
  getStudentsByClass,
};
