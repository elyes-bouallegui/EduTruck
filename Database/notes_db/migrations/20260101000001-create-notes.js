"use strict";

/**
 * Create the `notes` table for the EduTruck notes-service.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("notes", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      evaluationId: { type: Sequelize.INTEGER, allowNull: false, references: { model: "evaluations", key: "id" } },
      etudiantId: { type: Sequelize.INTEGER, allowNull: false },
      valeur: { type: Sequelize.DECIMAL(5, 2), allowNull: true, defaultValue: null },
      commentaire: { type: Sequelize.TEXT, allowNull: true },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP") },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP") },
    });

    await queryInterface.addIndex("notes", ["evaluationId", "etudiantId"], { unique: true, name: "notes_evaluationId_etudiantId_key" });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("notes");
  },
};
