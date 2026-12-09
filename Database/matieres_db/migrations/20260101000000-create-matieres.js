"use strict";

/**
 * Create the `matieres` table for the EduTruck matiere_service.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("matieres", {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      nom_matiere: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      coefficient: {
        type: Sequelize.DECIMAL(4, 2),
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      niveau: {
        type: Sequelize.STRING(2),
        allowNull: false,
        defaultValue: "1",
      },
      filiere: {
        type: Sequelize.STRING(10),
        allowNull: false,
        defaultValue: "SI",
      },
      specialite: {
        type: Sequelize.STRING(150),
        allowNull: false,
        defaultValue: "Génie Logiciel et Systèmes d'Information (GLSI)",
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },
    });

    await queryInterface.addIndex(
      "matieres",
      ["nom_matiere", "niveau", "filiere", "specialite"],
      {
        unique: true,
        name: "matieres_nom_matiere_niveau_filiere_specialite_key",
      },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable("matieres");
  },
};
