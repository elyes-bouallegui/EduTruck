const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/config");

// Les noms d'attributs = noms de colonnes PostgreSQL = noms du cahier des charges (§7).
const Utilisateur = sequelize.define(
  "Utilisateur",
  {
    idUtilisateur: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    nomUtilisateur: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },

    // Obligatoires pour le rôle « etudiant » (règle vérifiée dans la couche métier)
    nom: { type: DataTypes.STRING(50), allowNull: true },
    prenom: { type: DataTypes.STRING(50), allowNull: true },
    classe: { type: DataTypes.STRING(50), allowNull: true },

    // Rôle « enseignant » (optionnel)
    departement: { type: DataTypes.STRING(100), allowNull: true },

    email: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
      validate: { isEmail: true },
    },

    motDePasse: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },

    role: {
      type: DataTypes.ENUM("admin", "etudiant", "enseignant"),
      allowNull: false,
      defaultValue: "etudiant",
    },

    photoProfil: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    telephone: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },

    // desactiverUtilisateur : compte désactivé = connexion refusée
    actif: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },

    // Vrai tant que l'utilisateur a un mot de passe temporaire (1re connexion enseignant)
    doitChangerMotDePasse: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    tableName: "utilisateurs",
    timestamps: true,
    createdAt: "dateCreation",
    updatedAt: "dateModification",
  },
);

module.exports = Utilisateur;
