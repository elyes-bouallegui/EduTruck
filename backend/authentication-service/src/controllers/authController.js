const Utilisateur = require("../models/Utilisateur");
const { Op } = require("sequelize");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const {
  parseImage,
  saveImage,
  deleteImage,
} = require("../utils/profilePictureStorage");

const { verifyToken } = require("../middlewares/authMiddleware");

const changerMotDePasse = async (args) => {
  try {
    const { jeton, ancienMdp, nouveauMdp } = args || {};

    if (typeof ancienMdp !== "string" || typeof nouveauMdp !== "string") {
      return {
        succes: false,
        message: "Champs obligatoires manquants.",
        jeton: "",
      };
    }
    if (nouveauMdp.length < 8) {
      return { succes: false, message: "Minimum 8 caractères.", jeton: "" };
    }
    if (nouveauMdp === ancienMdp) {
      return {
        succes: false,
        message: "Le nouveau mot de passe doit être différent.",
        jeton: "",
      };
    }

    const { idUtilisateur } = verifyToken(jeton);
    const user = await Utilisateur.findByPk(idUtilisateur);
    if (!user || user.actif === false) {
      return { succes: false, message: "Utilisateur introuvable.", jeton: "" };
    }

    if (!(await bcrypt.compare(ancienMdp, user.motDePasse))) {
      return {
        succes: false,
        message: "Ancien mot de passe incorrect.",
        jeton: "",
      };
    }

    user.motDePasse = await bcrypt.hash(nouveauMdp, 10);
    user.doitChangerMotDePasse = false;
    await user.save();

    const nouveauJeton = jwt.sign(
      { sub: String(user.idUtilisateur), role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "1h" },
    );

    return {
      succes: true,
      message: "Mot de passe modifié.",
      jeton: nouveauJeton,
    };
  } catch (error) {
    console.error("changerMotDePasse error:", error);
    const auth = ["JsonWebTokenError", "TokenExpiredError"].includes(
      error.name,
    );
    return {
      succes: false,
      message: auth
        ? "Session expirée, reconnecte-toi."
        : "Échec du changement de mot de passe.",
      jeton: "",
    };
  }
};

// ========================
// REGISTER
// ========================
const creerCompte = async (args) => {
  try {
    const {
      nomUtilisateur,
      email,
      motDePasse,
      telephone,
      donneesImage,
      typeMime,
    } = args;

    // 1. Validate required fields
    if (
      typeof nomUtilisateur !== "string" ||
      !nomUtilisateur.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof motDePasse !== "string" ||
      !motDePasse
    ) {
      return {
        succes: false,
        message: "Nom d'utilisateur, email et mot de passe obligatoires.",
      };
    }

    // 2. Normalize input
    const normalizedUsername = nomUtilisateur.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone =
      typeof telephone === "string" && telephone.trim()
        ? telephone.trim()
        : null;

    // 2b. Validate the optional profile picture before anything is saved
    let image = null;

    if (typeof donneesImage === "string" && donneesImage.trim()) {
      image = parseImage(donneesImage, typeMime);

      if (!image.ok) {
        return { succes: false, message: image.message };
      }
    }

    // 3. Check duplicate email
    const existingEmail = await Utilisateur.findOne({
      where: { email: normalizedEmail },
    });

    if (existingEmail) {
      return {
        succes: false,
        message: "Email déjà utilisé.",
      };
    }

    // 4. Check duplicate phone if provided
    if (normalizedPhone) {
      const existingPhone = await Utilisateur.findOne({
        where: { telephone: normalizedPhone },
      });

      if (existingPhone) {
        return {
          succes: false,
          message: "Téléphone déjà utilisé.",
        };
      }
    }

    // 5. Hash password
    const hashedPassword = await bcrypt.hash(motDePasse, 10);

    // 6. Store the profile picture (if any), then create the user
    const photoProfil = image
      ? await saveImage(image.buffer, image.extension)
      : null;

    let user;

    try {
      user = await Utilisateur.create({
        nomUtilisateur: normalizedUsername,
        email: normalizedEmail,
        telephone: normalizedPhone,
        motDePasse: hashedPassword,
        role: "etudiant",
        photoProfil,
      });
    } catch (error) {
      // Do not leave an orphan file if the user could not be created
      await deleteImage(photoProfil);
      throw error;
    }

    return {
      succes: true,
      message: "Compte créé avec succès.",
      idUtilisateur: user.idUtilisateur,
      photoProfil: user.photoProfil || "",
    };
  } catch (error) {
    console.error("Register error:", error);

    return {
      succes: false,
      message: "Échec de la création du compte.",
    };
  }
};

// ========================
// LOGIN
// ========================
const seConnecter = async (args) => {
  try {
    const { identifiant, motDePasse } = args;

    // 1. Validate input
    if (
      typeof identifiant !== "string" ||
      !identifiant.trim() ||
      typeof motDePasse !== "string" ||
      !motDePasse
    ) {
      return {
        succes: false,
        message: "Identifiant et mot de passe obligatoires.",
        jeton: "",
      };
    }

    // 2. JWT secret must be configured
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing from .env");

      return {
        succes: false,
        message: "Erreur de configuration du service d'authentification.",
        jeton: "",
      };
    }

    // 3. Normalize identifier
    const value = identifiant.trim();

    // 4. Find user by email OR phone
    const user = await Utilisateur.findOne({
      where: {
        [Op.or]: [{ email: value.toLowerCase() }, { telephone: value }],
      },
    });

    if (!user) {
      return {
        succes: false,
        message: "Identifiants incorrects.",
        jeton: "",
      };
    }

    // 5. Compare the password
    const passwordMatches = await bcrypt.compare(motDePasse, user.motDePasse);

    if (!passwordMatches) {
      return {
        succes: false,
        message: "Identifiants incorrects.",
        jeton: "",
      };
    }

    // 5b. Compte désactivé (desactiverUtilisateur)
    if (user.actif === false) {
      return {
        succes: false,
        message: "Compte désactivé.",
        jeton: "",
      };
    }

    // 6. Generate JWT
    const jeton = jwt.sign(
      {
        sub: String(user.idUtilisateur),
        role: user.role,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || "1h",
      },
    );

    // 7. Return successful login response
    return {
      succes: true,
      message: "Connexion réussie.",
      jeton,
      idUtilisateur: user.idUtilisateur,
      nomUtilisateur: user.nomUtilisateur,
      email: user.email,
      telephone: user.telephone || "",
      role: user.role,
      nomAffiche:
        [user.prenom, user.nom].filter(Boolean).join(" ") ||
        user.nomUtilisateur,
      doitChangerMotDePasse: user.doitChangerMotDePasse,
    };
  } catch (error) {
    console.error("Login error:", error);

    return {
      succes: false,
      message: "Échec de la connexion.",
      jeton: "",
    };
  }
};

module.exports = { creerCompte, seConnecter, changerMotDePasse };
