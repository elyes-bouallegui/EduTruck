const { DataTypes } = require("sequelize");
const sequelize = require("../config/config");

// Spécialités d'un enseignant (le service d'authentification ne les connaît pas)
const EnseignantSpecialite = sequelize.define(
  "EnseignantSpecialite",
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
    specialite: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
  },
  {
    tableName: "enseignant_specialites",
    timestamps: false,
    indexes: [{ unique: true, fields: ["enseignantId", "specialite"] }],
  },
);

module.exports = EnseignantSpecialite;
