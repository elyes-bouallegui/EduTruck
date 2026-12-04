const Evaluation = require("./Evaluation");
const Note = require("./Note");

Evaluation.hasMany(Note, {
  foreignKey: "evaluationId",
  as: "notes",
});

Note.belongsTo(Evaluation, {
  foreignKey: "evaluationId",
  as: "evaluation",
});

module.exports = {
  Evaluation,
  Note,
};
