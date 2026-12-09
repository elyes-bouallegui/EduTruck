// seeders/seedData.js
// Données de départ de matiere-service (valeurs validées par config/classes.js).

const GLSI = "Génie Logiciel et Systèmes d'Information (GLSI)";
const EMB = "Systèmes embarqués et Internet des objets";
const MAT = "Matériaux d'ingénierie et techniques d'industrialisation";
const ELEC = "Systèmes électriques et énergies renouvelables";

// niveau : "1" | "2" | "3" | "M"   —   coefficient : de 0.01 à 5
const MATIERES = [
  // LN SI · GLSI (niveau 1)
  {
    nom_matiere: "Algorithmique",
    coefficient: 3,
    niveau: "1",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Base de données",
    coefficient: 3,
    niveau: "1",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Réseaux",
    coefficient: 2,
    niveau: "1",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Programmation Web",
    coefficient: 2,
    niveau: "1",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Systèmes d'exploitation",
    coefficient: 2,
    niveau: "1",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Mathématiques appliquées",
    coefficient: 2,
    niveau: "1",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Anglais technique",
    coefficient: 1,
    niveau: "1",
    filiere: "SI",
    specialite: GLSI,
  },

  // LN ISI
  {
    nom_matiere: "Systèmes embarqués",
    coefficient: 3,
    niveau: "1",
    filiere: "ISI",
    specialite: EMB,
  },
  {
    nom_matiere: "Internet des objets",
    coefficient: 2,
    niveau: "1",
    filiere: "ISI",
    specialite: EMB,
  },

  // Autres licences
  {
    nom_matiere: "Télécommunications numériques",
    coefficient: 3,
    niveau: "1",
    filiere: "TIC",
    specialite: "Télécommunications",
  },
  {
    nom_matiere: "Productique industrielle",
    coefficient: 2,
    niveau: "1",
    filiere: "GM",
    specialite: "Productique",
  },
  {
    nom_matiere: "Électronique de puissance",
    coefficient: 3,
    niveau: "1",
    filiere: "EEA",
    specialite: "Électronique",
  },

  // Masters
  {
    nom_matiere: "Matériaux composites",
    coefficient: 2,
    niveau: "M",
    filiere: "MPGM",
    specialite: MAT,
  },
  {
    nom_matiere: "Systèmes électriques",
    coefficient: 3,
    niveau: "M",
    filiere: "MPGE",
    specialite: ELEC,
  },
  {
    nom_matiere: "Nanomatériaux",
    coefficient: 3,
    niveau: "M",
    filiere: "MRNE",
    specialite: "Nanomatériaux",
  },
  {
    nom_matiere: "Électronique embarquée avancée",
    coefficient: 2,
    niveau: "M",
    filiere: "MRNE",
    specialite: "Électronique embarquée",
  },

  // ---- Niveau 2 ----
  {
    nom_matiere: "Programmation orientée objet",
    coefficient: 3,
    niveau: "2",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Conception UML",
    coefficient: 2,
    niveau: "2",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Systèmes d'information",
    coefficient: 2,
    niveau: "2",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Probabilités et statistiques",
    coefficient: 2,
    niveau: "2",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Microcontrôleurs",
    coefficient: 3,
    niveau: "2",
    filiere: "ISI",
    specialite: EMB,
  },
  {
    nom_matiere: "Capteurs et acquisition",
    coefficient: 2,
    niveau: "2",
    filiere: "ISI",
    specialite: EMB,
  },
  {
    nom_matiere: "Traitement du signal",
    coefficient: 3,
    niveau: "2",
    filiere: "TIC",
    specialite: "Télécommunications",
  },
  {
    nom_matiere: "Automatique linéaire",
    coefficient: 3,
    niveau: "2",
    filiere: "EEA",
    specialite: "Automatique",
  },

  // ---- Niveau 3 ----
  {
    nom_matiere: "Génie logiciel",
    coefficient: 3,
    niveau: "3",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Développement mobile",
    coefficient: 3,
    niveau: "3",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Architecture des SI",
    coefficient: 2,
    niveau: "3",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Projet de fin d'études",
    coefficient: 5,
    niveau: "3",
    filiere: "SI",
    specialite: GLSI,
  },
  {
    nom_matiere: "Systèmes temps réel",
    coefficient: 3,
    niveau: "3",
    filiere: "ISI",
    specialite: EMB,
  },
  {
    nom_matiere: "Objets connectés avancés",
    coefficient: 2,
    niveau: "3",
    filiere: "ISI",
    specialite: EMB,
  },
  {
    nom_matiere: "Fabrication assistée par ordinateur",
    coefficient: 3,
    niveau: "3",
    filiere: "GM",
    specialite: "Productique",
  },
  {
    nom_matiere: "Machines électriques",
    coefficient: 3,
    niveau: "3",
    filiere: "EEA",
    specialite: "Électrotechnique",
  },

  // ---- Master (en plus de ceux du niveau 1 ci-dessus) ----
  {
    nom_matiere: "Procédés de fabrication avancés",
    coefficient: 3,
    niveau: "M",
    filiere: "MPGM",
    specialite: MAT,
  },
  {
    nom_matiere: "Gestion de la production",
    coefficient: 2,
    niveau: "M",
    filiere: "MPGM",
    specialite: MAT,
  },
  {
    nom_matiere: "Énergies renouvelables",
    coefficient: 3,
    niveau: "M",
    filiere: "MPGE",
    specialite: ELEC,
  },
  {
    nom_matiere: "Réseaux électriques intelligents",
    coefficient: 2,
    niveau: "M",
    filiere: "MPGE",
    specialite: ELEC,
  },
  {
    nom_matiere: "Nanostructures et caractérisation",
    coefficient: 3,
    niveau: "M",
    filiere: "MRNE",
    specialite: "Nanomatériaux",
  },
  {
    nom_matiere: "Méthodologie de la recherche",
    coefficient: 2,
    niveau: "M",
    filiere: "MRNE",
    specialite: "Nanomatériaux",
  },
  {
    nom_matiere: "Systèmes embarqués communicants",
    coefficient: 3,
    niveau: "M",
    filiere: "MRNE",
    specialite: "Électronique embarquée",
  },
];

// Enseignants : leurs identifiants viennent du service d'authentification (autre base),
// donc je ne peux pas les deviner. Remplis cette liste avec les vrais ids
// (colonne idUtilisateur de la table des utilisateurs), puis relance le seeder.
// Laisse [] pour ne semer que les matières.
//
// Exemple :
// {
//   enseignantId: 3,
//   specialites: [GLSI],
//   affectations: [
//     { matiere: "Algorithmique", niveau: "1", filiere: "SI", role: "Responsable" },
//     { matiere: "Réseaux", niveau: "1", filiere: "SI", role: "TP" },
//   ],
// },
const ENSEIGNANTS = [
  {
    nomUtilisateur: "enseignant1",
    specialites: ["Télécommunications"],
    affectations: [
      { matiere: "Télécommunications numériques", niveau: "1", filiere: "TIC", role: "Co-enseignant" },
    ],
  },
  {
    nomUtilisateur: "enseignant2",
    specialites: [GLSI],
    affectations: [
      { matiere: "Algorithmique", niveau: "1", filiere: "SI", role: "Co-enseignant" },
    ],
  },
  {
    nomUtilisateur: "enseignant3",
    specialites: [GLSI],
    affectations: [
      { matiere: "Réseaux", niveau: "1", filiere: "SI", role: "Responsable" },
    ],
  },
  {
    nomUtilisateur: "ali@gmail.com",
    specialites: [GLSI],
    affectations: [
      { matiere: "Algorithmique", niveau: "1", filiere: "SI", role: "Responsable" },
      { matiere: "Base de données", niveau: "1", filiere: "SI", role: "Co-enseignant" },
      { matiere: "Réseaux", niveau: "1", filiere: "SI", role: "TP" },
      { matiere: "Programmation orientée objet", niveau: "2", filiere: "SI", role: "Responsable" },
      { matiere: "Conception UML", niveau: "2", filiere: "SI", role: "TP" },
    ],
  },
];

module.exports = { MATIERES, ENSEIGNANTS };