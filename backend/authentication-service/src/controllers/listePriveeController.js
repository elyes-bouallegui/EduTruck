const crypto = require("crypto");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { verifyAdminToken } = require("../middlewares/authMiddleware");
const Utilisateur = require("../models/Utilisateur");
const ListePrivee = require("../models/ListePrivee");

const DUREE_SECONDES = 7200; // 2 heures
const LONGUEUR_MIN = 8;
const LONGUEUR_MAX = 72; // limite de bcrypt

const LISTES = {
  etudiants: { variable: "LISTE_ETUDIANTS_MOT_DE_PASSE" },
  enseignants: { variable: "LISTE_ENSEIGNANTS_MOT_DE_PASSE" },
};

const sha256 = (valeur) =>
  crypto.createHash("sha256").update(String(valeur), "utf8").digest();

// Comparaison en temps constant (les deux condensats font 32 octets).
const memeMotDePasse = (saisi, attendu) =>
  crypto.timingSafeEqual(sha256(saisi), sha256(attendu));

const echec = (message) => ({
  succes: false,
  message,
  jetonPrive: "",
  expireDansSecondes: 0,
  expireLe: "",
});

// Administrateur ACTIF : jeton valide, rôle admin (lu en base) et compte actif.
async function verifierAdminActif(jeton) {
  const admin = await verifyAdminToken(jeton);
  const compte = await Utilisateur.findByPk(admin.idUtilisateur);
  if (!compte || compte.actif === false) {
    throw new Error("Accès refusé.");
  }
  return admin;
}

// Vérifie un mot de passe : hash bcrypt en base s'il existe, sinon valeur du .env.
// Retourne true / false, ou null si aucun mot de passe n'est configuré.
async function verifierMotDePasseListe(cle, saisi) {
  const enregistre = await ListePrivee.findByPk(cle);
  if (enregistre) {
    return bcrypt.compare(saisi, enregistre.motDePasse);
  }

  const attendu = process.env[LISTES[cle].variable];
  if (!attendu) return null;
  return memeMotDePasse(saisi, attendu);
}

async function deverrouiller(args, cle) {
  let admin;
  try {
    admin = await verifierAdminActif(args && args.jeton);
  } catch (_err) {
    return echec("Accès refusé.");
  }

  const motDePasse = args && args.motDePasse;
  if (typeof motDePasse !== "string" || !motDePasse) {
    return echec("Mot de passe requis.");
  }

  if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET manquant dans le .env");
    return echec("Fonction non configurée sur le serveur.");
  }

  const valide = await verifierMotDePasseListe(cle, motDePasse);
  if (valide === null) {
    console.error(`${LISTES[cle].variable} manquant dans le .env`);
    return echec("Fonction non configurée sur le serveur.");
  }
  if (!valide) {
    return echec("Mot de passe incorrect.");
  }

  // Pas de claim "sub" : ce jeton ne peut pas servir de jeton de connexion.
  const jetonPrive = jwt.sign(
    { typ: "liste_privee", liste: cle, adm: admin.idUtilisateur },
    process.env.JWT_SECRET,
    { expiresIn: DUREE_SECONDES },
  );

  return {
    succes: true,
    message: "Liste déverrouillée.",
    jetonPrive,
    expireDansSecondes: DUREE_SECONDES,
    expireLe: new Date(Date.now() + DUREE_SECONDES * 1000).toISOString(),
  };
}

async function modifierMotDePasse(args, cle) {
  let admin;
  try {
    admin = await verifierAdminActif(args && args.jeton);
  } catch (_err) {
    return { succes: false, message: "Accès refusé." };
  }

  const ancien = args && args.ancienMotDePasse;
  const nouveau = args && args.nouveauMotDePasse;

  if (typeof ancien !== "string" || !ancien) {
    return { succes: false, message: "Ancien mot de passe requis." };
  }
  if (typeof nouveau !== "string" || !nouveau) {
    return { succes: false, message: "Nouveau mot de passe requis." };
  }
  if (nouveau.length < LONGUEUR_MIN || nouveau.length > LONGUEUR_MAX) {
    return {
      succes: false,
      message: `Le nouveau mot de passe doit contenir entre ${LONGUEUR_MIN} et ${LONGUEUR_MAX} caractères.`,
    };
  }
  if (nouveau === ancien) {
    return {
      succes: false,
      message: "Le nouveau mot de passe doit être différent de l'ancien.",
    };
  }

  const valide = await verifierMotDePasseListe(cle, ancien);
  if (valide === null) {
    console.error(`${LISTES[cle].variable} manquant dans le .env`);
    return {
      succes: false,
      message: "Fonction non configurée sur le serveur.",
    };
  }
  if (!valide) {
    return { succes: false, message: "Ancien mot de passe incorrect." };
  }

  const hash = await bcrypt.hash(nouveau, 10);
  await ListePrivee.upsert({
    liste: cle,
    motDePasse: hash,
    modifiePar: Number(admin.idUtilisateur),
  });

  return { succes: true, message: "Mot de passe de la liste modifié." };
}

module.exports = {
  deverrouillerDonneesPrivees: (args) => deverrouiller(args, "etudiants"),
  deverrouillerListeEnseignants: (args) => deverrouiller(args, "enseignants"),
  modifierMotDePasseListeEtudiants: (args) =>
    modifierMotDePasse(args, "etudiants"),
  modifierMotDePasseListeEnseignants: (args) =>
    modifierMotDePasse(args, "enseignants"),
};
