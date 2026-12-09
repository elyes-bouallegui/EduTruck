"use strict";

/**
 * Create the `utilisateurs` table for the EduTruck authentication_service.
 *
 * Reproduces the current structure of the live `authentication_db` database, as defined by
 * the Sequelize model `backend/authentication-service/src/models/Utilisateur.js`
 * (news branch, commit 61a562e).
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "utilisateurs",
      {
        idUtilisateur: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        nomUtilisateur: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true,
        },
        nom: { type: Sequelize.STRING(50), allowNull: true },
        prenom: { type: Sequelize.STRING(50), allowNull: true },
        departement: { type: Sequelize.STRING(100), allowNull: true },
        email: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true,
        },
        motDePasse: {
          type: Sequelize.STRING(100),
          allowNull: false,
        },
        role: {
          type: Sequelize.ENUM("admin", "etudiant", "enseignant"),
          allowNull: false,
          defaultValue: "etudiant",
        },
        photoProfil: { type: Sequelize.STRING, allowNull: true },
        telephone: { type: Sequelize.STRING, allowNull: true, unique: true },
        actif: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: true,
        },
        doitChangerMotDePasse: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: false,
        },
        dateCreation: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
        },
        dateModification: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
        },
      },
      {
        timestamps: true,
        createdAt: "dateCreation",
        updatedAt: "dateModification",
      },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable("utilisateurs");
    await queryInterface.sequelize.query(
      "DROP TYPE IF EXISTS enum_utilisateurs_role;",
    );
  },
};
