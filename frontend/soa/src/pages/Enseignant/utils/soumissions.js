import { useEffect, useState } from "react";

const KEY = "edutruck_soumissions";
export const STATUT = { ATTENTE: "en_attente", VALIDE: "valide", REFUSE: "refuse" };

const lire = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
};
const ecrire = (liste) => {
  localStorage.setItem(KEY, JSON.stringify(liste));
  window.dispatchEvent(new Event("soumissions-changed"));
};
const modifier = (id, patch) =>
  ecrire(lire().map((s) => (s.id === id ? { ...s, ...patch } : s)));

/* Liste réactive : se met à jour quand une autre page modifie les données */
export function useSoumissions() {
  const [liste, setListe] = useState(lire);
  useEffect(() => {
    const maj = () => setListe(lire());
    window.addEventListener("soumissions-changed", maj);
    window.addEventListener("storage", maj);
    return () => {
      window.removeEventListener("soumissions-changed", maj);
      window.removeEventListener("storage", maj);
    };
  }, []);
  return liste;
}

/* ---------- Enseignant ---------- */
export function envoyerSoumission({ classe, matiere, coef, types, lignes, pdf, enseignant }) {
  // TODO : POST /soumissions (multipart : fichier PDF + lignes)
  const s = {
    id: `s${Date.now()}`,
    classe, matiere, coef, types, lignes, pdf, enseignant,
    statut: STATUT.ATTENTE,
    envoyeLe: new Date().toISOString(),
    traiteLe: null,
    motif: "",
  };
  ecrire([...lire(), s]);
  return s;
}

/* ---------- Administrateur uniquement ---------- */
export const validerSoumission = (id) =>
  // TODO : PUT /soumissions/:id/valider
  modifier(id, { statut: STATUT.VALIDE, traiteLe: new Date().toISOString(), motif: "" });

export const refuserSoumission = (id, motif) =>
  // TODO : PUT /soumissions/:id/refuser  { motif }
  modifier(id, { statut: STATUT.REFUSE, traiteLe: new Date().toISOString(), motif });

/* ---------- Étudiant : uniquement SES bulletins validés ---------- */
export const normTexte = (s) =>
  String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\./g, "").trim().toLowerCase();

// Démo : « Amine B. » correspond à « Amine Ben Salah ».
// Avec le vrai backend, on filtre par identifiant de l'étudiant connecté.
const memeEtudiant = (a, b) => {
  const [a1, ...ar] = normTexte(a).split(/\s+/);
  const [b1, ...br] = normTexte(b).split(/\s+/);
  if (a1 !== b1) return false;
  const ia = (ar[0] || "")[0];
  const ib = (br[0] || "")[0];
  return !ia || !ib || ia === ib;
};

export function bulletinsDe(liste, nom) {
  // pour chaque classe + matière, seule la dernière soumission compte
  const dernieres = new Map();
  [...liste]
    .sort((a, b) => a.envoyeLe.localeCompare(b.envoyeLe))
    .forEach((s) => dernieres.set(`${s.classe}|${s.matiere}`, s));

  return [...dernieres.values()]
    .filter((s) => s.statut === STATUT.VALIDE)
    .map((s) => {
      const l = s.lignes.find((x) => memeEtudiant(x.nom, nom));
      return l
        ? { id: s.id, classe: s.classe, matiere: s.matiere, coef: s.coef, types: s.types,
            notes: l.notes, moy: l.moy, valideLe: s.traiteLe }
        : null;
    })
    .filter(Boolean);
}

export function moyenneGenerale(bulletins) {
  const ok = bulletins.filter((b) => b.moy != null);
  const coefs = ok.reduce((s, b) => s + b.coef, 0);
  return coefs ? ok.reduce((s, b) => s + b.moy * b.coef, 0) / coefs : null;
}