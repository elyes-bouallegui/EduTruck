/* ================= DONNEES PARTAGEES ================= */

export const COLORS = [
  "#ffab4a",
  "#f0c4a0",
  "#c9cff2",
  "#9fb4d6",
  "#ff9fc0",
  "#7f89e0",
];

/* Niveaux : Licence (1, 2, 3) et Master.
   Les ids sont les valeurs envoyées au backend ("1", "2", "3", "M"). */
export const NIVEAUX = [
  { id: "1", label: "Niveau 1" },
  { id: "2", label: "Niveau 2" },
  { id: "3", label: "Niveau 3" },
  { id: "M", label: "Master" },
];

/* ================= FILIERES ET SPECIALITES =================
   Mêmes valeurs que backend/config/classes.js (le backend les valide).
   Chaque filière possède :
   - la liste des niveaux où elle existe (niveaux)
   - sa propre liste de spécialités / parcours. */

export const FILIERES = [
  {
    id: "SI",
    short: "LN SI",
    nom: "Sciences de l'informatique",
    niveaux: ["1", "2", "3"],
    specialites: ["Génie Logiciel et Systèmes d'Information (GLSI)"],
  },
  {
    id: "ISI",
    short: "LN ISI",
    nom: "Ingénierie des systèmes informatiques",
    niveaux: ["1", "2", "3"],
    specialites: ["Systèmes embarqués et Internet des objets"],
  },
  {
    id: "TIC",
    short: "LN TIC",
    nom: "Technologies de l'information et de la communication",
    niveaux: ["1", "2", "3"],
    specialites: ["Télécommunications"],
  },
  {
    id: "GM",
    short: "LN GM",
    nom: "Génie mécanique",
    niveaux: ["1", "2", "3"],
    specialites: ["Productique"],
  },
  {
    id: "EEA",
    short: "LN EEA",
    nom: "Électronique, électrotechnique et automatique",
    niveaux: ["1", "2", "3"],
    specialites: ["Électronique", "Électrotechnique", "Automatique"],
  },
  {
    id: "MPGM",
    short: "MP GM",
    nom: "Mastère professionnel en génie mécanique",
    niveaux: ["M"],
    specialites: ["Matériaux d'ingénierie et techniques d'industrialisation"],
  },
  {
    id: "MPGE",
    short: "MP GE",
    nom: "Mastère professionnel en génie électrique",
    niveaux: ["M"],
    specialites: ["Systèmes électriques et énergies renouvelables"],
  },
  {
    id: "MRNE",
    short: "MR NE",
    nom: "Mastère de recherche en nanomatériaux et électronique embarquée",
    niveaux: ["M"],
    specialites: ["Nanomatériaux", "Électronique embarquée"],
  },
];

/* Rôles d'une affectation (un seul par affectation côté backend) */
export const ROLES = ["Responsable", "Co-enseignant", "TP"];

// "Responsable" -> { isResponsable: true, isCoEnseignant: false, isTP: false }
export const roleToFlags = (role) => ({
  isResponsable: role === "Responsable",
  isCoEnseignant: role === "Co-enseignant",
  isTP: role === "TP",
});

// { isResponsable, isCoEnseignant, isTP } -> "Responsable" | "Co-enseignant" | "TP"
export const roleOf = (a) =>
  a.isResponsable
    ? "Responsable"
    : a.isCoEnseignant
      ? "Co-enseignant"
      : a.isTP
        ? "TP"
        : "";

export const INITIAL_NOTIFICATIONS = [
  {
    id: 1,
    title: "Bienvenue sur EduTruck",
    text: "Gérez vos matières, enseignants et coefficients ici.",
    time: "aujourd'hui",
    read: true,
  },
];
