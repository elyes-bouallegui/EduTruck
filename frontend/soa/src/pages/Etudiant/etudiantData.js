// src/pages/Etudiant/etudiantData.js
// Données de DÉMONSTRATION + calculs (moyennes, mention, décision).
// Remplace getReleve() par un appel à ton service quand l'API des notes sera prête.

export const ETUDIANT = {
  numero: "ET-2026-0142",
  filiere: "Licence SI · GLSI",
  niveau: "2ème année",
  annee: "2025–2026",
};

// Pondérations : matière avec TP (DS 30 % · TP 20 % · Examen 50 %) ou sans TP (DS 30 % · Examen 70 %)
const AVEC_TP = { ds: 0.3, tp: 0.2, examen: 0.5 };
const SANS_TP = { ds: 0.3, examen: 0.7 };

export const SEMESTRES = [
  {
    id: "S1",
    label: "Semestre 1",
    periode: "Sept. 2025 – Janv. 2026",
    statut: "disponible",
    rang: 1,
    effectif: 28,
    matieres: [
      { nom: "Algorithmique", icon: "code", enseignant: "Ahmed Ben Ali", coef: 3, poids: AVEC_TP, ds: 17, tp: 17, examen: 18 },
      { nom: "Base de données", icon: "database", enseignant: "Ahmed Ben Ali", coef: 3, poids: SANS_TP, ds: 15, tp: null, examen: 17.6 },
      { nom: "Réseaux", icon: "network", enseignant: "Mohamed Trabelsi", coef: 2, poids: SANS_TP, ds: 14.5, tp: null, examen: 16.5 },
      { nom: "Programmation Web", icon: "globe", enseignant: "Mohamed Trabelsi", coef: 2, poids: AVEC_TP, ds: 15, tp: 16, examen: 17 },
      { nom: "Systèmes d'exploitation", icon: "monitor", enseignant: "Karim Mansouri", coef: 2, poids: SANS_TP, ds: 15, tp: null, examen: 16 },
    ],
  },
  {
    id: "S2",
    label: "Semestre 2",
    periode: "Févr. 2026 – Juin 2026",
    statut: "en_cours",
    rang: null,
    effectif: 28,
    matieres: [
      { nom: "Génie logiciel", icon: "code", enseignant: "Ahmed Ben Ali", coef: 3, poids: AVEC_TP, ds: 16, tp: null, examen: null },
      { nom: "Architecture des ordinateurs", icon: "monitor", enseignant: "Karim Mansouri", coef: 2, poids: AVEC_TP, ds: 15, tp: 16, examen: null },
      { nom: "Mathématiques appliquées", icon: "chart", enseignant: "Nadia Bouzid", coef: 2, poids: SANS_TP, ds: 13, tp: null, examen: null },
      { nom: "Anglais technique", icon: "file", enseignant: "Salma Gharbi", coef: 1, poids: SANS_TP, ds: 17, tp: null, examen: null },
      { nom: "Sécurité informatique", icon: "network", enseignant: "Sami Jlassi", coef: 2, poids: AVEC_TP, ds: null, tp: null, examen: null },
    ],
  },
];

/** Moyenne d'une matière (ignore les notes pas encore saisies). null si aucune note. */
export function moyenneMatiere(m) {
  let somme = 0;
  let poids = 0;
  for (const k of Object.keys(m.poids)) {
    const v = m[k];
    if (v !== null && v !== undefined) {
      somme += v * m.poids[k];
      poids += m.poids[k];
    }
  }
  return poids ? somme / poids : null;
}

/** Moyenne générale pondérée par les coefficients. */
export function moyenneGenerale(matieres) {
  let somme = 0;
  let coefs = 0;
  matieres.forEach((m) => {
    const a = moyenneMatiere(m);
    if (a !== null) {
      somme += a * m.coef;
      coefs += m.coef;
    }
  });
  return coefs ? somme / coefs : null;
}

export const mention = (a) =>
  a === null ? "—" : a < 10 ? "Ajourné" : a < 12 ? "Passable" : a < 14 ? "Assez bien" : a < 16 ? "Bien" : "Très bien";

// classes CSS des pastilles (déjà définies dans Dashboard.css + EtudiantPages.css)
export const mentionClass = (a) =>
  a === null ? "mention-none" : a < 10 ? "mention-fail" : a < 12 ? "mention-pass" : a < 14 ? "mention-average" : a < 16 ? "mention-good" : "mention-excellent";

export const fmt = (n) => (n === null || n === undefined ? "—" : Number(n).toFixed(2).replace(".", ","));

export const decision = (moyenne, statut) =>
  statut !== "disponible" ? "En attente" : moyenne !== null && moyenne >= 10 ? "Admis" : "À rattraper";

export const appreciation = (moyenne, statut) => {
  if (statut !== "disponible") return "Bulletin provisoire : les notes d'examen ne sont pas toutes publiées.";
  if (moyenne === null) return "—";
  if (moyenne >= 16) return "Excellent travail. Félicitations du conseil de classe.";
  if (moyenne >= 14) return "Très bon semestre. Continue sur cette lancée.";
  if (moyenne >= 12) return "Résultats satisfaisants. Peut encore progresser.";
  if (moyenne >= 10) return "Semestre validé. Des efforts restent à fournir.";
  return "Résultats insuffisants. Un travail de rattrapage est nécessaire.";
};

/** À remplacer par ton appel SOAP (ex: await listerNotes()). */
export function getReleve() {
  return new Promise((resolve) => setTimeout(() => resolve({ etudiant: ETUDIANT, semestres: SEMESTRES }), 150));
}