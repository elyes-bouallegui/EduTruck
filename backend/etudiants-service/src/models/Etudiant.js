const { DataTypes } = require("sequelize");
const sequelize = require("../config/config");
const {
  trimIfString,
  erreurNumeroEtudiant,
  erreurDateNaissance,
  erreurProfilAcademique,
} = require("../utils/validators");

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
      allowNull: true,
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
      allowNull: true,
      set(value) {
        this.setDataValue("niveau", trimIfString(value));
      },
    },

    dateNaissance: {
      type: DataTypes.DATEONLY,
      allowNull: true,
      validate: {
        isValidDateNaissance(value) {
          const erreur = erreurDateNaissance(value);
          if (erreur) throw new Error(erreur);
        },
      },
    },

    filiere: {
      type: DataTypes.STRING(50),
      allowNull: true,
      set(value) {
        this.setDataValue("filiere", trimIfString(value));
      },
    },

    specialite: {
      type: DataTypes.STRING(100),
      allowNull: true,
      set(value) {
        this.setDataValue("specialite", trimIfString(value));
      },
    },

    actif: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },

    etablissement: {
      type: DataTypes.STRING(100),
      allowNull: true,
      set(value) {
        this.setDataValue("etablissement", trimIfString(value));
      },
    },

    cin: {
      type: DataTypes.STRING(8),
      allowNull: true,
      set(value) {
        this.setDataValue(
          "cin",
          typeof value === "string" ? value.trim() : value,
        );
      },
      validate: {
        is: {
          args: /^\d{8}$/,
          msg: "Le CIN doit contenir exactement 8 chiffres.",
        },
      },
    },

    anneeUniversitaire: {
      type: DataTypes.STRING(9),
      allowNull: true,
      set(value) {
        this.setDataValue("anneeUniversitaire", trimIfString(value));
      },
    },

    groupe: {
      type: DataTypes.STRING(10),
      allowNull: true,
      set(value) {
        this.setDataValue("groupe", trimIfString(value));
      },
    },

    statutAcademique: {
      type: DataTypes.ENUM("NON_RENSEIGNE", "EN_ATTENTE", "APPROUVE", "REFUSE"),
      allowNull: false,
      defaultValue: "NON_RENSEIGNE",
    },

    motifRefus: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "etudiants",
    timestamps: true,
    validate: {
      profilAcademiqueValide() {
        const statutsAvecProfilObligatoire = ["EN_ATTENTE", "APPROUVE"];

        if (!statutsAvecProfilObligatoire.includes(this.statutAcademique)) {
          return;
        }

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
