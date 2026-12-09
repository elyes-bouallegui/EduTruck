"use strict";

/**
 * Create the `enseignant_matieres` table for the EduTruck matiere_service.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("enseignant_matieres", {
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
      matiereId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "matieres",
          key: "id",
        },
      },
      isResponsable: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      isTP: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      isCoEnseignant: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },
    });

    await queryInterface.addIndex(
      "enseignant_matieres",
      ["enseignantId", "matiereId"],
      {
        unique: true,
        name: "uq_enseignant_matiere",
      },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable("enseignant_matieres");
  },
};
