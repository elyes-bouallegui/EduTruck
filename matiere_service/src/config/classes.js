// config/classes.js
// Niveaux, filières et spécialités gérés par matiere-service
// (mêmes valeurs que le frontend : src/composants/data.js)

const NIVEAUX = ["1", "2", "3", "M"];

const FILIERES = {
  SI: {
    niveaux: ["1", "2", "3"],
    specialites: ["Génie Logiciel et Systèmes d'Information (GLSI)"],
  },
  ISI: {
    niveaux: ["1", "2", "3"],
    specialites: ["Systèmes embarqués et Internet des objets"],
  },
  TIC: { niveaux: ["1", "2", "3"], specialites: ["Télécommunications"] },
  GM: { niveaux: ["1", "2", "3"], specialites: ["Productique"] },
  EEA: {
    niveaux: ["1", "2", "3"],
    specialites: ["Électronique", "Électrotechnique", "Automatique"],
  },
  MPGM: {
    niveaux: ["M"],
    specialites: ["Matériaux d'ingénierie et techniques d'industrialisation"],
  },
  MPGE: {
    niveaux: ["M"],
    specialites: ["Systèmes électriques et énergies renouvelables"],
  },
  MRNE: {
    niveaux: ["M"],
    specialites: ["Nanomatériaux", "Électronique embarquée"],
  },
};

const SPECIALITES = [
  ...new Set(Object.values(FILIERES).flatMap((f) => f.specialites)),
];

module.exports = { NIVEAUX, FILIERES, SPECIALITES };
