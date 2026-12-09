"use strict";

/**
 * Create the `etudiants` table for the EduTruck etudiants-service.
 *
 * Academic key: niveau + filiere + specialite + groupe (no `classe` column).
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "etudiants",
      {
        idUtilisateur: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          allowNull: false,
        },
        numeroEtudiant: {
          type: Sequelize.STRING(30),
          allowNull: true,
          unique: true,
        },
        niveau: { type: Sequelize.STRING(10), allowNull: true },
        dateNaissance: { type: Sequelize.DATEONLY, allowNull: true },
        filiere: { type: Sequelize.STRING(50), allowNull: true },
        specialite: { type: Sequelize.STRING(100), allowNull: true },
        actif: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: true,
        },
        etablissement: { type: Sequelize.STRING(100), allowNull: true },
        cin: { type: Sequelize.STRING(8), allowNull: true },
        anneeUniversitaire: { type: Sequelize.STRING(9), allowNull: true },
        groupe: { type: Sequelize.STRING(10), allowNull: true },
        statutAcademique: {
          type: Sequelize.ENUM(
            "NON_RENSEIGNE",
            "EN_ATTENTE",
            "APPROUVE",
            "REFUSE",
          ),
          allowNull: false,
          defaultValue: "NON_RENSEIGNE",
        },
        motifRefus: { type: Sequelize.TEXT, allowNull: true },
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
      },
      {
        timestamps: true,
        createdAt: "createdAt",
        updatedAt: "updatedAt",
      },
    );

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
    await queryInterface.dropTable("etudiants");
    await queryInterface.sequelize.query(
      "DROP TYPE IF EXISTS enum_etudiants_statutAcademique;",
    );
  },
};
