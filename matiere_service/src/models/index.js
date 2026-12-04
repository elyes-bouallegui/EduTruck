const Matiere = require("./Matiere");
const EnseignantMatiere = require("./EnseignantMatiere");
const EnseignantSpecialite = require("./EnseignantSpecialite");

Matiere.hasMany(EnseignantMatiere, {
  foreignKey: "matiereId",
  as: "enseignants",
});

EnseignantMatiere.belongsTo(Matiere, {
  foreignKey: "matiereId",
  as: "matiere",
});

module.exports = {
  Matiere,
  EnseignantMatiere,
  EnseignantSpecialite,
};
