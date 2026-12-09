const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/config");

// Mot de passe (hash bcrypt) de chaque liste privée, modifiable depuis l'interface.
// Une seule ligne par liste : "etudiants" ou "enseignants".
// Tant qu'aucune ligne n'existe pour une liste, le mot de passe du .env fait foi.
const ListePrivee = sequelize.define(
  "ListePrivee",
  {
    liste: {
      type: DataTypes.STRING(20),
      primaryKey: true,
      validate: { isIn: [["etudiants", "enseignants"]] },
    },

    motDePasse: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },

    // Administrateur qui a effectué la dernière modification
    modifiePar: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  {
    tableName: "listes_privees",
    timestamps: true,
    createdAt: false,
    updatedAt: "dateModification",
  },
);

module.exports = ListePrivee;
