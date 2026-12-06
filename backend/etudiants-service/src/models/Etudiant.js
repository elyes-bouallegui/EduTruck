const { DataTypes } = require("sequelize");
const sequelize = require("../config/config");
const {
  trimIfString,
  erreurNumeroEtudiant,
  erreurDateInscription,
  erreurProfilAcademique,
} = require("../utils/validators");

// Le schéma est géré par migration (migrations/), jamais par sync({ alter: true }).
// Aucun defaultScope : les étudiants inactifs ne sont pas masqués globalement.
const Etudiant = sequelize.define(
  "Etudiant",
  {
    // Fourni par l'Authentication Service : pas d'auto-incrément, pas de clé étrangère.
    idUtilisateur: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false,
      autoIncrement: false,
      validate: {
        isInt: { msg: "L'identifiant utilisateur doit être un entier." },
        min: { args: [1], msg: "L'identifiant utilisateur doit être positif." },
      },
    },

    numeroEtudiant: {
      type: DataTypes.STRING(30),
      allowNull: false,
      unique: true,
      set(value) {
        this.setDataValue("numeroEtudiant", trimIfString(value));
      },
      validate: {
        formatNumeroEtudiant(value) {
          const erreur = erreurNumeroEtudiant(value);
          if (erreur) throw new Error(erreur);
        },
      },
    },

    niveau: {
      type: DataTypes.STRING(10),
      allowNull: false,
      set(value) {
        this.setDataValue("niveau", trimIfString(value));
      },
    },

    filiere: {
      type: DataTypes.STRING(50),
      allowNull: false,
      set(value) {
        this.setDataValue("filiere", trimIfString(value));
      },
    },

    specialite: {
      type: DataTypes.STRING(100),
      allowNull: false,
      set(value) {
        this.setDataValue("specialite", trimIfString(value));
      },
    },

    dateInscription: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      validate: {
        dateReelleNonFuture(value) {
          const erreur = erreurDateInscription(value);
          if (erreur) throw new Error(erreur);
        },
      },
    },

    actif: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: "etudiants",
    timestamps: true,
    validate: {
      // Valide TOUJOURS la combinaison complète niveau + filière + spécialité.
      profilAcademiqueValide() {
        const erreur = erreurProfilAcademique({
          niveau: this.niveau,
          filiere: this.filiere,
          specialite: this.specialite,
        });
        if (erreur) throw new Error(erreur);
      },
    },
  },
);

module.exports = Etudiant;
