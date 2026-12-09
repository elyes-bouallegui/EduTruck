const { DataTypes } = require("sequelize");
const sequelize = require("../config/config");

// Historique auditable des décisions du workflow de validation.
// Une ligne par action (soumis | valide | refuse) sur une évaluation.
const DecisionHistorique = sequelize.define(
  "DecisionHistorique",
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

    // soumis | valide | refuse
    action: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },

    acteurId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    // enseignant | admin
    acteurRole: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },

    motif: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    commentaire: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    dateAction: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "decision_historique",
    timestamps: false,
    indexes: [
      { fields: ["evaluationId"] },
      { fields: ["dateAction"] },
    ],
  },
);

module.exports = DecisionHistorique;
