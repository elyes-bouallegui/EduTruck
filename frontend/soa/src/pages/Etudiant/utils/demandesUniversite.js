// src/pages/Etudiant/utils/demandesUniversite.js
// Demandes « Informations université » envoyées par les étudiants à l'administration.
// Même principe que utils/soumissions.js : stockage local + hook qui se met à jour tout seul.
// Quand ton serveur ESB gèrera ces demandes, remplace seulement les fonctions « ecrire / lire ».
import { useSyncExternalStore } from "react";

export const STATUT = {
  ATTENTE: "en_attente", // « En cours »
  VALIDE: "valide",
  REFUSE: "refuse",
};

/* Mêmes listes que la page Matières (à importer aussi dans MatieresDesign) */
export const NIVEAUX = ["1ère année", "2ème année", "3ème année"];
export const SECTIONS = ["GLSI", "ISI"];

/** Année universitaire en cours : de septembre à août (ex. 2026-2027). */
export function anneeUniversitaireCourante(date = new Date()) {
  const y = date.getFullYear();
  return date.getMonth() >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

/* ---------- Stockage ---------- */

const CLE = "demandesUniversite";

function lire() {
  try {
    return JSON.parse(localStorage.getItem(CLE) || "[]");
  } catch {
    return [];
  }
}

let cache = lire();
const abonnes = new Set();
const notifier = () => abonnes.forEach((f) => f());

function ecrire(liste) {
  cache = liste;
  try {
    localStorage.setItem(CLE, JSON.stringify(liste));
  } catch {
    /* stockage plein ou indisponible : on garde au moins la version en mémoire */
  }
  notifier();
}

// L'admin et l'étudiant peuvent être ouverts dans deux onglets
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === CLE) {
      cache = lire();
      notifier();
    }
  });
}

const abonner = (f) => {
  abonnes.add(f);
  return () => abonnes.delete(f);
};

/* ---------- Lecture ---------- */

const meme = (a, b) =>
  String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

const memeDossier = (d, email, idUtilisateur) =>
  (idUtilisateur && Number(d.idUtilisateur) === Number(idUtilisateur)) ||
  (email && meme(d.email, email));

export const useDemandes = () => useSyncExternalStore(abonner, () => cache);

export const demandeDe = (email, idUtilisateur = 0) =>
  cache.find((d) => memeDossier(d, email, idUtilisateur)) || null;

export function useDemandeDe(email, idUtilisateur = 0) {
  const liste = useDemandes();
  return liste.find((d) => memeDossier(d, email, idUtilisateur)) || null;
}

/** Niveau et section d'un étudiant, une fois sa demande validée (sinon null). */
export function classeDe(email) {
  const d = demandeDe(email);
  return d && d.statut === STATUT.VALIDE ? { niveau: d.niveau, section: d.section } : null;
}

/* ---------- Actions ---------- */

/** Envoie (ou renvoie après un refus) la demande d'un étudiant : statut « en cours ». */
export function envoyerDemande(infos) {
  const existante = demandeDe(infos.email, infos.idUtilisateur);
  if (existante && existante.statut !== STATUT.REFUSE) {
    throw new Error(
      existante.statut === STATUT.VALIDE
        ? "Tes informations sont déjà validées."
        : "Une demande est déjà en cours de validation.",
    );
  }

  const demande = {
    id: `dem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ...infos,
    statut: STATUT.ATTENTE,
    motif: "",
    envoyeLe: new Date().toISOString(),
    traiteLe: null,
  };

  ecrire([
    demande,
    ...cache.filter((d) => !memeDossier(d, infos.email, infos.idUtilisateur)),
  ]);
  return demande;
}

/** Synchronise une demande locale avec l'état officiel retourné par etudiants-service. */
export function synchroniserDemandeServeur(infos) {
  if (!infos?.statut) return null;
  const existante = demandeDe(infos.email, infos.idUtilisateur);
  const fused = {
    id: existante?.id || `dem-srv-${infos.idUtilisateur || Date.now()}`,
    ...existante,
    ...infos,
    envoyeLe: existante?.envoyeLe || infos.envoyeLe || new Date().toISOString(),
  };
  ecrire([
    fused,
    ...cache.filter((d) => !memeDossier(d, infos.email, infos.idUtilisateur)),
  ]);
  return fused;
}

const maj = (id, patch) =>
  ecrire(cache.map((d) => (d.id === id ? { ...d, ...patch } : d)));

export const validerDemande = (id) =>
  maj(id, { statut: STATUT.VALIDE, motif: "", traiteLe: new Date().toISOString() });

export const refuserDemande = (id, motif) =>
  maj(id, { statut: STATUT.REFUSE, motif, traiteLe: new Date().toISOString() });