// src/pages/Etudiant/utils/etudiantData.js  (version de secours)

const POIDS = { ds: 0.3, tp: 0.2, examen: 0.5 };

export const fmt = (v) =>
  v === null || v === undefined || Number.isNaN(v)
    ? "—"
    : (Math.round(v * 100) / 100).toString().replace(".", ",");

/* Relevé de l'étudiant (à remplacer par votre API).
   Les noms de matières doivent être identiques à ceux de l'enseignant. */
const RELEVE = {
  etudiant: {
    annee: "2026-2027",
    numero: "ET-2026-001",
    filiere: "Génie logiciel",
    niveau: "2e année",
  },
  semestres: [
    {
      id: "S1",
      label: "Semestre 1",
      periode: "Sept. 2026 - Janv. 2027",
      statut: "disponible",
      rang: 3,
      effectif: 8,
      matieres: [
        { nom: "Services Web et SOA", enseignant: "Ahmed Benali", icon: "globe", coef: 2, ds: null, tp: null, examen: null, poids: { ds: 0.3, tp: 0.2, examen: 0.5 } },
        { nom: "Bases de données", enseignant: "Ahmed Benali", icon: "database", coef: 3, ds: null, tp: null, examen: null, poids: { ds: 0.3, tp: 0.2, examen: 0.5 } },
      ],
    },
    {
      id: "S2",
      label: "Semestre 2",
      periode: "Févr. 2027 - Juin 2027",
      statut: "en cours",
      rang: null,
      effectif: 8,
      matieres: [
        { nom: "Réseaux", enseignant: "Mohamed Trabelsi", icon: "network", coef: 2, ds: null, tp: null, examen: null, poids: { ds: 0.4, tp: 0, examen: 0.6 } },
      ],
    },
  ],
};

export const SEMESTRES = RELEVE.semestres;

export const getReleve = () => Promise.resolve(RELEVE);

/* Moyenne d'une matière : les notes absentes sont ignorées (poids renormalisés) */
export function moyenneMatiere(m) {
  const poids = m.poids || POIDS;
  const parts = ["ds", "tp", "examen"]
    .filter((k) => poids[k] > 0 && m[k] !== null && m[k] !== undefined && !Number.isNaN(m[k]))
    .map((k) => [poids[k], m[k]]);
  const total = parts.reduce((s, [p]) => s + p, 0);
  return total ? parts.reduce((s, [p, n]) => s + p * n, 0) / total : null;
}

export function moyenneGenerale(matieres) {
  const ok = matieres
    .map((m) => ({ coef: m.coef, moy: moyenneMatiere(m) }))
    .filter((x) => x.moy !== null);
  const coefs = ok.reduce((s, x) => s + x.coef, 0);
  return coefs ? ok.reduce((s, x) => s + x.moy * x.coef, 0) / coefs : null;
}

export function mention(v) {
  if (v === null || v === undefined) return "—";
  if (v >= 16) return "Très bien";
  if (v >= 14) return "Bien";
  if (v >= 12) return "Assez bien";
  if (v >= 10) return "Passable";
  return "Insuffisant";
}

export function mentionClass(v) {
  if (v === null || v === undefined) return "m-none";
  if (v >= 14) return "m-high";
  if (v >= 10) return "m-mid";
  return "m-low";
}

export function decision(generale, statut) {
  if (statut !== "disponible" || generale === null) return "En attente";
  return generale >= 10 ? "Admis" : "Ajourné";
}

export function appreciation(generale, statut) {
  if (statut !== "disponible" || generale === null)
    return "Bulletin provisoire : l'appréciation sera rédigée après la publication de toutes les notes.";
  if (generale >= 16) return "Résultats excellents. Félicitations du conseil de classe.";
  if (generale >= 14) return "Très bon semestre, continue sur cette lancée.";
  if (generale >= 12) return "Bon travail, des progrès sont encore possibles.";
  if (generale >= 10) return "Semestre validé. Un effort supplémentaire est conseillé.";
  return "Résultats insuffisants. Un accompagnement est recommandé.";
}