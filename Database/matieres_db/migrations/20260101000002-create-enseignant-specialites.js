"use strict";

/**
 * Create the `enseignant_specialites` table for the EduTruck matiere_service.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("enseignant_specialites", {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      enseignantId: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      specialite: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
    });

    await queryInterface.addIndex(
      "enseignant_specialites",
      ["enseignantId", "specialite"],
      {
        unique: true,
        name: "enseignant_specialites_enseignantId_specialite_key",
      },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable("enseignant_specialites");
  },
};
