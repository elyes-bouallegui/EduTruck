// src/pages/Etudiant/messagerieData.js
// Messagerie étudiant ⇄ enseignants. Les conversations sont gardées dans le navigateur
// (localStorage) pour la démonstration. Remplace les 4 fonctions « API » ci-dessous par des
// appels à ton service de messagerie quand il existera.

import { SEMESTRES } from "./donneesEtudiant";

const CLE = "messagerie-etudiant-v1";

// Simule une réponse automatique de l'enseignant (DÉMO). Mets false pour la désactiver.
export const DEMO_REPONSE_AUTO = true;

const COULEURS = ["#e74b60", "#ff9a62", "#8a8cf0", "#3fb6a0", "#e8a33d", "#b36cd9"];

const sansAccent = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Enseignants qui enseignent à l'étudiant (déduits des matières de ses semestres). */
export function listerEnseignants() {
  const map = new Map();
  SEMESTRES.forEach((s) =>
    s.matieres.forEach((m) => {
      if (!m.enseignant) return;
      const t = map.get(m.enseignant) || { nom: m.enseignant, matieres: [] };
      if (!t.matieres.includes(m.nom)) t.matieres.push(m.nom);
      map.set(m.enseignant, t);
    })
  );

  return [...map.values()].map((t, i) => {
    const [prenom, ...reste] = sansAccent(t.nom).split(/\s+/);
    return {
      id: `${prenom}-${reste.join("")}`,
      nom: t.nom,
      matieres: t.matieres,
      initiales: t.nom.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase(),
      couleur: COULEURS[i % COULEURS.length],
      email: `${prenom}.${reste.join("")}@edutruck.tn`,
      disponibilite: "Lun – Jeu · 14h – 16h",
    };
  });
}

const il = (jours, h, min) => {
  const d = new Date();
  d.setDate(d.getDate() - jours);
  d.setHours(h, min, 0, 0);
  return d.toISOString();
};

const graines = () => ({
  "ahmed-benali": [
    { id: 1, de: "etudiant", texte: "Bonjour Monsieur, j'ai une question sur le TP 3 d'Algorithmique (tri fusion).", matiere: "Algorithmique", date: il(1, 9, 12), lu: true },
    { id: 2, de: "enseignant", texte: "Bonjour ! Oui, dis-moi ce qui te bloque. Tu peux aussi passer à mon bureau jeudi.", matiere: "Algorithmique", date: il(1, 11, 5), lu: true },
    { id: 3, de: "etudiant", texte: "Je ne comprends pas comment calculer la complexité de la fusion.", matiere: "Algorithmique", date: il(1, 11, 30), lu: true },
  ],
  "mohamed-trabelsi": [
    { id: 4, de: "enseignant", texte: "Les notes du DS de Réseaux sont publiées. Passe me voir si tu veux consulter ta copie.", matiere: "Réseaux", date: il(0, 8, 40), lu: false },
  ],
});

const lire = () => {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE) || "null");
    if (brut) return brut;
  } catch { /* données illisibles : on repart des exemples */ }
  const g = graines();
  localStorage.setItem(CLE, JSON.stringify(g));
  return g;
};

const ecrire = (data) => localStorage.setItem(CLE, JSON.stringify(data));

const assembler = () => {
  const data = lire();
  const convs = listerEnseignants().map((enseignant) => ({ enseignant, messages: data[enseignant.id] || [] }));
  const dernier = (c) => (c.messages.length ? new Date(c.messages[c.messages.length - 1].date).getTime() : 0);
  // récentes d'abord, puis les conversations vides par ordre alphabétique
  return convs.sort((a, b) => dernier(b) - dernier(a) || a.enseignant.nom.localeCompare(b.enseignant.nom, "fr"));
};

/* ---------------- « API » (à remplacer par ton service) ---------------- */

export const chargerConversations = async () => assembler();

export async function envoyerMessage(enseignantId, { texte, matiere }) {
  const data = lire();
  const liste = data[enseignantId] || [];
  liste.push({ id: Date.now(), de: "etudiant", texte: texte.trim().slice(0, 1000), matiere: matiere || "", date: new Date().toISOString(), lu: true });
  data[enseignantId] = liste;
  ecrire(data);
  return assembler();
}

export async function marquerLu(enseignantId) {
  const data = lire();
  data[enseignantId] = (data[enseignantId] || []).map((m) => ({ ...m, lu: true }));
  ecrire(data);
  return assembler();
}

export async function recevoirReponseAuto(enseignantId, matiere) {
  const data = lire();
  const liste = data[enseignantId] || [];
  liste.push({
    id: Date.now(),
    de: "enseignant",
    texte: "Bien reçu, merci. Je regarde ça et je te réponds dans la journée.",
    matiere: matiere || "",
    date: new Date().toISOString(),
    lu: false,
    auto: true,
  });
  data[enseignantId] = liste;
  ecrire(data);
  return assembler();
}

/* ---------------- Affichage ---------------- */

export const formatHeure = (iso) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

export function libelleJour(iso) {
  const d = new Date(iso);
  const auj = new Date();
  const hier = new Date();
  hier.setDate(auj.getDate() - 1);
  const meme = (a, b) => a.toDateString() === b.toDateString();
  if (meme(d, auj)) return "Aujourd'hui";
  if (meme(d, hier)) return "Hier";
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

export const nonLus = (conv) => conv.messages.filter((m) => m.de === "enseignant" && !m.lu).length;

export const SUGGESTIONS = [
  { label: "Question sur le cours", texte: (m) => `Bonjour, j'ai une question sur le cours${m ? ` de ${m}` : ""} : ` },
  { label: "Demander un rendez-vous", texte: () => "Bonjour, serait-il possible d'avoir un rendez-vous cette semaine ? Je suis disponible " },
  { label: "Question sur ma note", texte: (m) => `Bonjour, j'aimerais comprendre ma note${m ? ` en ${m}` : ""} et consulter ma copie si possible. ` },
];