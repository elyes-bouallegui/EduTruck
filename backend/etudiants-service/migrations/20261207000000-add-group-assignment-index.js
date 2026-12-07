"use strict";

/**
 * Index composite pour accélérer les requêtes de comptage par groupe.
 *
 * L'affectation automatique de groupe (src/services/assignationGroupe.js) compte
 * les étudiants actifs par (niveau, filiere, specialite, groupe). Cet index couvre
 * la clause WHERE et le GROUP BY pour éviter un parcours complet de la table.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addIndex("etudiants", [
      "niveau",
      "filiere",
      "specialite",
      "actif",
      "groupe",
    ], {
      name: "etudiants_groupe_assignment_idx",
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex(
      "etudiants",
      "etudiants_groupe_assignment_idx",
    );
  },
};
