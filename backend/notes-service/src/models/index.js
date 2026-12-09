const Evaluation = require("./Evaluation");
const Note = require("./Note");
const DecisionHistorique = require("./DecisionHistorique");

Evaluation.hasMany(Note, {
  foreignKey: "evaluationId",
  as: "notes",
});

Note.belongsTo(Evaluation, {
  foreignKey: "evaluationId",
  as: "evaluation",
});

Evaluation.hasMany(DecisionHistorique, {
  foreignKey: "evaluationId",
  as: "historique",
});

DecisionHistorique.belongsTo(Evaluation, {
  foreignKey: "evaluationId",
  as: "evaluation",
});

module.exports = {
  Evaluation,
  Note,
  DecisionHistorique,
};
