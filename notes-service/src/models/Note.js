const { DataTypes } = require("sequelize");
const sequelize = require("../config/config");

const Note = sequelize.define(
  "Note",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    evaluationId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    etudiantId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    valeur: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      defaultValue: null,
      validate: {
        min: 0,
      },
    },

    commentaire: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "notes",
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ["evaluationId", "etudiantId"],
      },
    ],
  },
);

module.exports = Note;
