const { DataTypes } = require("sequelize");
const sequelize = require("../config/config");

// Statut de validation d'une évaluation dans le workflow enseignant → admin.
//   brouillon : l'enseignant saisit/modifie ses notes (par défaut, invisible des stats officielles)
//   soumis    : envoyé à l'administration, en attente de décision
//   valide    : validé par l'admin — compté dans les bulletins et statistiques officiels
//   refuse    : refusé par l'admin (motifRefus obligatoire) — l'enseignant corrige puis renvoie
const STATUT_VALIDATION = ["brouillon", "soumis", "valide", "refuse"];

const Evaluation = sequelize.define(
  "Evaluation",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    matiereId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    enseignantId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    niveau: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },

    filiere: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },

    specialite: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },

    groupe: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },

    titre: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },

    typeEvaluation: {
      type: DataTypes.ENUM("DS", "EXAMEN", "TP", "ORAL"),
      allowNull: false,
    },

    bareme: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      validate: {
        min: 0.01,
      },
    },

    coefficient: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      validate: {
        min: 0.01,
      },
    },

    dateEvaluation: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },

    semestre: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 1,
        max: 2,
      },
    },

    anneeUniversitaire: {
      type: DataTypes.STRING(9),
      allowNull: false,
    },

    // --- Workflow de validation ---
    statutValidation: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "brouillon",
      validate: {
        isIn: [STATUT_VALIDATION],
      },
    },

    motifRefus: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    // id de l'administrateur ayant pris la dernière décision (valide/refuse)
    traitePar: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    traiteLe: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    soumisLe: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    commentaireSoumission: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "evaluations",
    timestamps: true,
  },
);

module.exports = Evaluation;
module.exports.STATUT_VALIDATION = STATUT_VALIDATION;
