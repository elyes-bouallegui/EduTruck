"use strict";

async function indexExists(queryInterface, tableName, indexName) {
  const indexes = await queryInterface.showIndex(tableName);
  return indexes.some((idx) => idx.name === indexName);
}

module.exports = {
  async up(queryInterface) {
    if (
      !(await indexExists(
        queryInterface,
        "enseignant_matieres",
        "uq_enseignant_matiere",
      ))
    ) {
      await queryInterface.addIndex(
        "enseignant_matieres",
        ["enseignantId", "matiereId"],
        {
          name: "uq_enseignant_matiere",
          unique: true,
        },
      );
    }
  },

  async down(queryInterface) {
    if (
      await indexExists(
        queryInterface,
        "enseignant_matieres",
        "uq_enseignant_matiere",
      )
    ) {
      await queryInterface.removeIndex(
        "enseignant_matieres",
        "uq_enseignant_matiere",
      );
    }
  },
};
