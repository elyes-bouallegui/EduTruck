const { DataTypes } = require("sequelize");
const sequelize = require("../config/config");

const EnseignantMatiere = sequelize.define(
  "EnseignantMatiere",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    enseignantId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    matiereId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    isResponsable: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    isTP: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    isCoEnseignant: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    tableName: "enseignant_matieres",
    timestamps: true,
    updatedAt: false,
    indexes: [
      {
        unique: true,
        name: "uq_enseignant_matiere",
        fields: ["enseignantId", "matiereId"],
      },
    ],
  },
);

module.exports = EnseignantMatiere;
