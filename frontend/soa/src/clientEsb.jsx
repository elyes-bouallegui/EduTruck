// src/esbClient.js
// Client SOAP du frontend (noms d'opérations et de champs = WSDL = cahier des charges) : parle uniquement au backend via /soap/auth (proxy vers http://localhost:3002/soap/auth)
import {
  makeAvatar,
  saveProfile,
  clearProfile,
  loadProfile,
} from "./pages/Etudiant/utils/stockageProfil";
const ESB = "/soap/auth";
const NS = "http://example.com/authentication";

// Rôles (en français, identiques à ceux du backend) : "etudiant" | "enseignant" | "admin"

const esc = (s = "") =>
  String(s).replace(
    /[<>&"']/g,
    (c) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
      })[c],
  );

async function call(op, fields) {
  const body = Object.entries(fields)
    .map(([k, v]) => `<${k}>${esc(v)}</${k}>`)
    .join("");
  // Même format que le client SOAP officiel (namespace par défaut, enfants sans préfixe)
  const envelope = `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tns="${NS}"><soap:Body><${op} xmlns="${NS}">${body}</${op}></soap:Body></soap:Envelope>`;

  let res;
  try {
    res = await fetch(ESB, {
      method: "POST",
      headers: {
        "Content-Type": "text/xml; charset=utf-8",
        SOAPAction: `"${op}"`, // = soapAction déclaré dans le WSDL
      },
      body: envelope,
    });
  } catch {
    // Aucune réponse HTTP : service arrêté, planté ou proxy mal configuré
    throw new Error(
      "Service d'authentification injoignable. Vérifiez qu'il est démarré (port 3002).",
    );
  }

  if (res.status === 502 || res.status === 503 || res.status === 504) {
    throw new Error(
      `Service d'authentification injoignable (HTTP ${res.status}). Vérifiez qu'il est démarré (port 3002).`,
    );
  }

  const text = await res.text();
  const doc = new DOMParser().parseFromString(text, "text/xml");

  // Erreur de parsing XML (réponse vide ou non-XML, ex: page d'erreur HTML du proxy)
  if (doc.getElementsByTagName("parsererror").length) {
    throw new Error(
      `Réponse invalide du serveur (HTTP ${res.status}).` +
        (text ? " " + text.slice(0, 200) : ""),
    );
  }

  // Fault SOAP 1.1 (faultstring) ou SOAP 1.2 (Reason/Text) : on affiche le vrai message
  const fault =
    doc.getElementsByTagNameNS("*", "faultstring")[0] ||
    doc.getElementsByTagNameNS("*", "Text")[0] ||
    doc.getElementsByTagNameNS("*", "Reason")[0];
  if (fault) throw new Error(fault.textContent);

  const resp = doc.getElementsByTagNameNS("*", op + "Reponse")[0];
  if (!resp) {
    throw new Error(`Réponse invalide du serveur (HTTP ${res.status}).`);
  }

  const out = {};
  [...resp.children].forEach((n) => (out[n.localName] = n.textContent));

  // Le backend répond success=false + message au lieu d'une erreur SOAP : on la transforme en erreur
  if (out.succes === "false")
    throw new Error(out.message || "Opération refusée.");

  return out;
}

const toBase64 = (file) =>
  new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(r.result.split(",")[1]);
    r.onerror = ko;
    r.readAsDataURL(file);
  });

/* ---------------- Session (jeton, rôle, nom) ---------------- */

const KEYS = ["jeton", "role", "nomAffiche", "idUtilisateur"];
const PRIV_TOKEN_KEY = "jetonPriveAdmin";
const PRIV_EXP_KEY = "jetonPriveExpireLe";
const TEACHERS_PRIV_TOKEN_KEY = "jetonPriveEnseignantsAdmin";
const TEACHERS_PRIV_EXP_KEY = "jetonPriveEnseignantsExpireLe";
const read = (k) => localStorage.getItem(k) || sessionStorage.getItem(k) || "";

export const getJeton = () => read("jeton");
export const getRole = () => read("role");
export const getNomAffiche = () => read("nomAffiche");
// Identifiant numérique de l'utilisateur (0 si session ouverte avant ce correctif)
export const getIdUtilisateur = () => Number(read("idUtilisateur")) || 0;

function clearUnlockSession(tokenKey, expKey) {
  sessionStorage.removeItem(tokenKey);
  sessionStorage.removeItem(expKey);
}

function readUnlockSession(tokenKey, expKey) {
  const jetonPrive = sessionStorage.getItem(tokenKey) || "";
  const expireLe = sessionStorage.getItem(expKey) || "";
  const expireMs = Date.parse(expireLe);
  if (!jetonPrive || !Number.isFinite(expireMs) || Date.now() >= expireMs) {
    clearUnlockSession(tokenKey, expKey);
    return null;
  }
  return { jetonPrive, expireLe, expireMs };
}

export const verrouillerDonneesPrivees = () =>
  clearUnlockSession(PRIV_TOKEN_KEY, PRIV_EXP_KEY);

export const getJetonPrive = () =>
  readUnlockSession(PRIV_TOKEN_KEY, PRIV_EXP_KEY);

export const verrouillerListeEnseignants = () =>
  clearUnlockSession(TEACHERS_PRIV_TOKEN_KEY, TEACHERS_PRIV_EXP_KEY);

export const getJetonListeEnseignants = () =>
  readUnlockSession(TEACHERS_PRIV_TOKEN_KEY, TEACHERS_PRIV_EXP_KEY);

// Efface seulement la session (le profil est géré à part)
function clearSession() {
  KEYS.forEach((k) => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
  verrouillerDonneesPrivees();
  verrouillerListeEnseignants();
}

// Déconnexion : efface la session ET le profil affiché (photo, nom, email, téléphone)
export function seDeconnecter() {
  clearSession();
  clearProfile();
}

function saveSession(r, remember) {
  clearSession();
  const s = remember ? localStorage : sessionStorage;
  s.setItem("jeton", r.jeton);
  s.setItem("role", r.role || "etudiant");
  s.setItem("nomAffiche", r.nomAffiche || r.nomUtilisateur || "");
  s.setItem("idUtilisateur", String(r.idUtilisateur ?? ""));
}

/* ---------------- Profil (photo, nom, email, téléphone) ---------------- */

/**
 * Récupère le profil depuis le serveur (opération SOAP GetProfile).
 * La photo arrive en Base64 brut : on la transforme en data URL pour <img src>.
 * En cas d'erreur (serveur injoignable, jeton expiré) la fonction lève une erreur ;
 * useProfile l'attrape et garde le profil local.
 */
export async function consulterProfil() {
  const jeton = getJeton();
  if (!jeton) return null;

  const r = await call("consulterProfil", { jeton });
  return {
    idUtilisateur: Number(r.idUtilisateur) || 0,
    nomUtilisateur: r.nomUtilisateur,
    email: r.email,
    telephone: r.telephone,
    photoProfil: r.donneesImage
      ? `data:${r.typeMime};base64,${r.donneesImage}`
      : undefined,
  };
}

/* ---------------- Étudiants ---------------- */

// Reçoit le FormData construit par <Register /> et appelle l'opération SOAP Register
export async function creerCompte(fd) {
  const photo = fd.get("photoProfil");
  const hasPhoto = photo && photo.size > 0;

  const r = await call("creerCompte", {
    nomUtilisateur: fd.get("nomUtilisateur"),
    email: fd.get("email"),
    motDePasse: fd.get("motDePasse"),
    telephone: fd.get("telephone") || "",
    typeMime: hasPhoto ? photo.type : "",
    donneesImage: hasPhoto ? await toBase64(photo) : "",
  });

  // Register ne renvoie pas de jeton : on connecte l'utilisateur tout de suite après l'inscription
  await seConnecter(fd.get("email"), fd.get("motDePasse"), true, "etudiant");

  // Garde ce que l'utilisateur vient de saisir pour l'afficher dans le profil
  const avatar = hasPhoto ? await makeAvatar(photo).catch(() => "") : "";
  clearProfile();
  saveProfile({
    nomUtilisateur: fd.get("nomUtilisateur"),
    email: fd.get("email"),
    telephone: fd.get("telephone") || "",
    photoProfil: avatar,
  });

  return r;
}

/**
 * Connexion. `portal` ("", "etudiant", "enseignant", "admin") : on refuse
 * les comptes d'un autre rôle. Renvoie { role, nomUtilisateur, ... }
 */
export async function seConnecter(
  email,
  motDePasse,
  remember = true,
  portal = "",
) {
  // Le backend attend le champ "identifiant" (email ou téléphone)
  const r = await call("seConnecter", { identifiant: email, motDePasse });

  if (portal && r.role !== portal) {
    throw new Error("Ce compte n'a pas accès à ce portail.");
  }

  saveSession(r, remember);

  // Profil local : on le garde seulement s'il appartient au même compte (évite d'afficher
  // la photo d'un autre utilisateur qui s'est connecté avant sur cet appareil)
  const mail = String(r.email || email).trim();
  const cached = loadProfile();
  if (!cached || (cached.email || "").toLowerCase() !== mail.toLowerCase()) {
    clearProfile();
  }
  saveProfile({
    email: mail,
    nomUtilisateur: r.nomUtilisateur,
    telephone: r.telephone,
  });

  return { ...r, doitChangerMotDePasse: r.doitChangerMotDePasse === "true" };
}

export const motDePasseOublie = (email) => call("motDePasseOublie", { email });
export const reinitialiserMotDePasse = (jeton, nouveauMdp) =>
  call("reinitialiserMotDePasse", { jeton, nouveauMdp });

// Changement de mot de passe de l'utilisateur connecté (ex: 1re connexion enseignant / admin)
export async function changerMotDePasse(ancienMdp, nouveauMdp) {
  const r = await call("changerMotDePasse", {
    jeton: getJeton(),
    ancienMdp,
    nouveauMdp,
  });
  (localStorage.getItem("jeton") ? localStorage : sessionStorage).setItem(
    "jeton",
    r.jeton,
  );
  return r;
}

/* ---------------- Administration (cahier §8 : Administration) ---------------- */

export const creerUtilisateur = ({
  prenom,
  nom,
  email,
  departement = "",
  envoyerEmail = false,
  role = "enseignant",
}) =>
  call("creerUtilisateur", {
    jeton: getJeton(),
    prenom,
    nom,
    email,
    departement,
    envoyerEmail,
    role,
  });

// Renvoie [{ idUtilisateur, nomAffiche, email, departement, actif, doitChangerMotDePasse, dateCreation }]
export async function listerUtilisateurs(role = "enseignant") {
  const r = await call("listerUtilisateurs", { jeton: getJeton(), role });
  return JSON.parse(r.utilisateursJson || "[]");
}

export const reinitialiserMotDePasseUtilisateur = (
  idUtilisateur,
  envoyerEmail = false,
) =>
  call("reinitialiserMotDePasseUtilisateur", {
    jeton: getJeton(),
    idUtilisateur,
    envoyerEmail,
  });

// Désactiver ou réactiver (cahier : desactiverUtilisateur)
export const modifierActivation = (idUtilisateur, actif) =>
  call("modifierActivation", { jeton: getJeton(), idUtilisateur, actif });

async function requestListUnlock(op, motDePasse, tokenKey, expKey) {
  const r = await call(op, {
    jeton: getJeton(),
    motDePasse,
  });

  const dureeSec = Number(r.expireDansSecondes) || 7200;
  const expireLe =
    r.expireLe && Number.isFinite(Date.parse(r.expireLe))
      ? r.expireLe
      : new Date(Date.now() + dureeSec * 1000).toISOString();

  sessionStorage.setItem(tokenKey, r.jetonPrive);
  sessionStorage.setItem(expKey, expireLe);

  return {
    jetonPrive: r.jetonPrive,
    expireDansSecondes: dureeSec,
    expireLe,
    expireMs: Date.parse(expireLe),
  };
}

// Vérifie le mot de passe administrateur et déverrouille la liste des étudiants pendant 2 heures.
export const deverrouillerDonneesPrivees = (motDePasse) =>
  requestListUnlock(
    "deverrouillerDonneesPrivees",
    motDePasse,
    PRIV_TOKEN_KEY,
    PRIV_EXP_KEY,
  );

export const modifierMotDePasseListeEtudiants = (
  ancienMotDePasse,
  nouveauMotDePasse,
) =>
  call("modifierMotDePasseListeEtudiants", {
    jeton: getJeton(),
    ancienMotDePasse,
    nouveauMotDePasse,
  });

// Vérifie le mot de passe administrateur et déverrouille la liste des enseignants pendant 2 heures.
export const deverrouillerListeEnseignants = (motDePasse) =>
  requestListUnlock(
    "deverrouillerListeEnseignants",
    motDePasse,
    TEACHERS_PRIV_TOKEN_KEY,
    TEACHERS_PRIV_EXP_KEY,
  );

export const modifierMotDePasseListeEnseignants = (
  ancienMotDePasse,
  nouveauMotDePasse,
) =>
  call("modifierMotDePasseListeEnseignants", {
    jeton: getJeton(),
    ancienMotDePasse,
    nouveauMotDePasse,
  });
