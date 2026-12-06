const crypto = require("crypto");
const bcrypt = require("bcrypt");
const Utilisateur = require("../models/Utilisateur");
const PasswordReset = require("../models/PasswordReset");
const { sequelize } = require("../config/config");
const { envoyerEmailReinitialisation } = require("../utils/mailer");
const { isAllowed } = require("../utils/rateLimiter");

// ========================
// CONFIGURATION
// ========================

// Durée de validité d'un token (minutes) — défaut 20 (compromis 15-30 min).
const TOKEN_TTL_MINUTES =
  Number(process.env.RESET_TOKEN_EXPIRES_IN_MINUTES) || 20;
const TOKEN_TTL_MS = TOKEN_TTL_MINUTES * 60 * 1000;

// Rate limiting (anti-brute-force / anti-spam de demandes)
const MAX_PER_EMAIL = Number(process.env.RESET_MAX_PER_EMAIL) || 3;
const EMAIL_WINDOW_MS = 15 * 60 * 1000; // 3 demandes / 15 minutes / email
const MAX_PER_IP = Number(process.env.RESET_MAX_PER_IP) || 10;
const IP_WINDOW_MS = 60 * 60 * 1000; // 10 demandes / heure / IP

// ========================
// RÉPONSES GÉNÉRIQUES (anti-énumération de comptes)
// ========================

// Toujours renvoyer la MÊME réponse succès pour motDePasseOublie,
// que l'email existe ou non. Ne révèle jamais l'existence d'un compte.
const GENERIC_OK = Object.freeze({
  succes: true,
  message:
    "Si un compte existe avec cette adresse, un email de réinitialisation vient d'être envoyé.",
});

// Message identique pour token invalide / expiré / déjà utilisé.
const GENERIC_RESET_FAIL = Object.freeze({
  succes: false,
  message:
    "Lien invalide ou expiré. Demande un nouveau lien de réinitialisation.",
});

// ========================
// UTILITAIRES
// ========================

// Hash SHA-256 d'un token. Le token brut n'est jamais stocké en base.
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Génère un token cryptographiquement sécurisé (64 caractères hex = 256 bits).
function generateToken() {
  return crypto.randomBytes(32).toString("hex");
}

// Validation format email (léger — la vraie contrainte est l'unicité en base).
function isValidEmail(email) {
  return (
    typeof email === "string" &&
    email.trim().length > 0 &&
    /^\S+@\S+\.\S+$/.test(email.trim())
  );
}

// ========================
// MOT DE PASSE OUBLIÉ
// ========================
// Étapes :
//  1. Valider le format de l'email (réponse générique si invalide)
//  2. Rate limiter par IP et par email
//  3. Chercher l'utilisateur (actif uniquement)
//  4. S'il existe :
//     a. Invalider les anciennes demandes non utilisées
//     b. Générer un token sécurisé + hash + expiration
//     c. Stocker uniquement le hash en base
//     d. Envoyer l'email avec le lien contenant le token brut
//  5. Toujours renvoyer GENERIC_OK (anti-énumération)
const motDePasseOublie = async (args) => {
  try {
    const { email } = args || {};

    // 1. Validation format — réponse générique (ne pas révéler que c'est invalide)
    if (!isValidEmail(email)) {
      return GENERIC_OK;
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 2. Rate limiting
    // Clé IP : en SOAP il n'y a pas d'objet req Express, on utilise une clé partagée.
    // Le rate limiting principal se fait par email (plus précis).
    if (!isAllowed("ip:soap-shared", MAX_PER_IP, IP_WINDOW_MS)) {
      return GENERIC_OK;
    }
    if (
      !isAllowed("email:" + normalizedEmail, MAX_PER_EMAIL, EMAIL_WINDOW_MS)
    ) {
      return GENERIC_OK;
    }

    // 3. Recherche de l'utilisateur actif
    const user = await Utilisateur.findOne({
      where: { email: normalizedEmail, actif: true },
    });

    // 4. Si l'utilisateur existe : générer token + envoyer email
    if (user) {
      // 4a. Invalider les anciennes demandes non utilisées pour cet utilisateur
      await PasswordReset.update(
        { utilise: true },
        {
          where: {
            idUtilisateur: user.idUtilisateur,
            utilise: false,
          },
        },
      );

      // 4b. Générer un nouveau token sécurisé
      const rawToken = generateToken();
      const tokenHash = hashToken(rawToken);
      const dateExpiration = new Date(Date.now() + TOKEN_TTL_MS);

      // 4c. Stocker UNIQUEMENT le hash (jamais le token brut)
      const resetRow = await PasswordReset.create({
        idUtilisateur: user.idUtilisateur,
        jetonHash: tokenHash,
        dateExpiration,
        utilise: false,
      });

      // 4d. Construire le lien de réinitialisation
      const appUrl = (process.env.APP_URL || "http://localhost:5173").replace(
        /\/+$/,
        "",
      );
      const resetUrl = `${appUrl}/reset-password?jeton=${rawToken}`;

      const nomAffiche =
        [user.prenom, user.nom].filter(Boolean).join(" ") ||
        user.nomUtilisateur;

      // Envoi email — ne pas lever d'erreur si l'envoi échoue

      try {
        await envoyerEmailReinitialisation(user.email, resetUrl, nomAffiche);
      } catch (mailErr) {
        console.error(
          "motDePasseOublie: échec envoi email (code ERR_MAIL_SEND).",
        );

        // Invalider le token si l'envoi de l'email échoue
        resetRow.utilise = true;
        await resetRow.save();
      }
    }

    // 5. Toujours la même réponse générique
    return GENERIC_OK;
  } catch (error) {
    // Aucune donnée sensible dans les logs (pas d'email, pas de token)
    console.error("motDePasseOublie error:", error.name || "Unknown");
    return GENERIC_OK;
  }
};

// ========================
// RÉINITIALISER MOT DE PASSE
// ========================
// Étapes :
//  1. Valider le format du token (64 hex) et du mot de passe (>= 8)
//  2. Hasher le token reçu et chercher la ligne (non utilisée)
//  3. Vérifier l'expiration
//  4. Vérifier que l'utilisateur existe et est actif
//  5. Hasher le nouveau mot de passe avec bcrypt(10) — mécanisme existant
//  6. Invalider ce token ET tous les autres tokens de l'utilisateur
//  7. Réponse succès (ou générique en cas d'échec)
const reinitialiserMotDePasse = async (args) => {
  try {
    const { jeton, nouveauMdp } = args || {};

    // 1. Validation du token : exactement 64 caractères hexadécimaux minuscules
    if (typeof jeton !== "string" || !/^[a-f0-9]{64}$/.test(jeton)) {
      return GENERIC_RESET_FAIL;
    }

    // Validation du mot de passe
    if (typeof nouveauMdp !== "string" || nouveauMdp.length < 8) {
      return {
        succes: false,
        message: "Le mot de passe doit contenir au moins 8 caractères.",
      };
    }

    // 2. Hasher le token reçu et chercher la ligne non utilisée
    const tokenHash = hashToken(jeton);
    const now = new Date();

    const reset = await PasswordReset.findOne({
      where: {
        jetonHash: tokenHash,
        utilise: false,
      },
    });

    // Token introuvable ou déjà utilisé → message générique
    if (!reset) {
      return GENERIC_RESET_FAIL;
    }

    // 3. Token expiré → marquer comme utilisé (nettoyage) + message générique
    if (reset.dateExpiration <= now) {
      reset.utilise = true;
      await reset.save();
      return GENERIC_RESET_FAIL;
    }

    // 4. Vérifier que l'utilisateur existe toujours et est actif
    const user = await Utilisateur.findByPk(reset.idUtilisateur);
    if (!user || user.actif === false) {
      reset.utilise = true;
      await reset.save();
      return GENERIC_RESET_FAIL;
    }

    // 5. Hasher le nouveau mot de passe
    const nouveauMdpHash = await bcrypt.hash(nouveauMdp, 10);

    // 6. Mettre à jour le mot de passe et invalider les tokens
    // dans une seule transaction (tout ou rien).
    await sequelize.transaction(async (transaction) => {
      user.motDePasse = nouveauMdpHash;
      user.doitChangerMotDePasse = false;

      await user.save({ transaction });

      await PasswordReset.update(
        { utilise: true },
        {
          where: { idUtilisateur: user.idUtilisateur },
          transaction,
        },
      );
    });

    return {
      succes: true,
      message: "Mot de passe modifié. Tu peux te connecter avec le nouveau.",
    };
  } catch (error) {
    console.error("reinitialiserMotDePasse error:", error.name || "Unknown");
    return {
      succes: false,
      message:
        "Échec de la réinitialisation. Réessaie ou demande un nouveau lien.",
    };
  }
};

module.exports = { motDePasseOublie, reinitialiserMotDePasse };
