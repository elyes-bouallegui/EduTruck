const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/config");

// Stocke UNIQUEMENT le hash (SHA-256) du token de réinitialisation.
// Le token brut n'est JAMAIS persisté : il voyage uniquement dans l'email envoyé.
// Table additive (password_resets) — ne touche pas la table utilisateurs existante.
const PasswordReset = sequelize.define(
  "PasswordReset",
  {
    idReset: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    // Référence vers utilisateurs.idUtilisateur. CASCADE : si l'utilisateur
    // est supprimé, ses tokens le sont aussi (sans toucher aux autres comptes).
    idUtilisateur: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "utilisateurs",
        key: "idUtilisateur",
      },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },

    // Hash SHA-256 du token (64 caractères hexadécimaux).
    // Unique : empêche les collisions et accélère la recherche.
    jetonHash: {
      type: DataTypes.STRING(64),
      allowNull: false,
      unique: true,
    },

    dateExpiration: {
      type: DataTypes.DATE,
      allowNull: false,
    },

    // true dès que le token a servi à changer le mot de passe (usage unique).
    // Aussi utilisé pour invalider les anciennes demandes lorsqu'une nouvelle est créée.
    utilise: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    tableName: "password_resets",
    timestamps: true,
    createdAt: "dateCreation",
    updatedAt: "dateModification",
  },
);

module.exports = PasswordReset;
