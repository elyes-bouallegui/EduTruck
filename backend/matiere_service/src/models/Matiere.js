const { DataTypes } = require("sequelize");
const sequelize = require("../config/config");

const Matiere = sequelize.define(
  "Matiere",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    nom_matiere: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },

    coefficient: {
      type: DataTypes.DECIMAL(4, 2),
      allowNull: false,
      validate: {
        min: 0.01,
      },
    },

    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    // "1", "2", "3" (licence) ou "M" (master)
    niveau: {
      type: DataTypes.STRING(2),
      allowNull: false,
      defaultValue: "1",
      validate: { isIn: [["1", "2", "3", "M"]] },
    },

    // Code de la filière : SI, ISI, TIC, GM, EEA, MPGM, MPGE, MRNE
    filiere: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "SI",
    },

    // Spécialité / parcours de la filière
    specialite: {
      type: DataTypes.STRING(150),
      allowNull: false,
      defaultValue: "Génie Logiciel et Systèmes d'Information (GLSI)",
    },
  },
  {
    tableName: "matieres",
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ["nom_matiere", "niveau", "filiere", "specialite"],
      },
    ],
  },
);

module.exports = Matiere;
