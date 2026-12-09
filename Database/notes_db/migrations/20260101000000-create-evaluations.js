"use strict";

/**
 * Create the `evaluations` table for the EduTruck notes-service.
 *
 * Academic targeting: niveau + filiere + specialite + groupe (no `classe`).
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("evaluations", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      matiereId: { type: Sequelize.INTEGER, allowNull: false },
      enseignantId: { type: Sequelize.INTEGER, allowNull: false },
      niveau: { type: Sequelize.STRING(10), allowNull: true },
      filiere: { type: Sequelize.STRING(50), allowNull: true },
      specialite: { type: Sequelize.STRING(100), allowNull: true },
      groupe: { type: Sequelize.STRING(10), allowNull: true },
      titre: { type: Sequelize.STRING(100), allowNull: false },
      typeEvaluation: { type: Sequelize.ENUM("DS", "EXAMEN", "TP", "ORAL"), allowNull: false },
      bareme: { type: Sequelize.DECIMAL(5, 2), allowNull: false },
      coefficient: { type: Sequelize.DECIMAL(5, 2), allowNull: false },
      dateEvaluation: { type: Sequelize.DATEONLY, allowNull: false },
      semestre: { type: Sequelize.INTEGER, allowNull: false },
      anneeUniversitaire: { type: Sequelize.STRING(9), allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP") },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP") },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("evaluations");
    await queryInterface.sequelize.query("DROP TYPE IF EXISTS enum_evaluations_typeEvaluation;");
  },
};
