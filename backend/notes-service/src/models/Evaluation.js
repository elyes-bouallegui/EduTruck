const { DataTypes } = require("sequelize");
const sequelize = require("../config/config");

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
  },
  {
    tableName: "evaluations",
    timestamps: true,
  },
);

module.exports = Evaluation;
