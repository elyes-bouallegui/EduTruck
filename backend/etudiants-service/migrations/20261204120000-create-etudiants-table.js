"use strict";

/**
 * Crée la table `etudiants` (base etudiants_db).
 *
 * - idUtilisateur : identifiant fourni par l'Authentication Service. Clé primaire
 *   SANS auto-incrément et SANS clé étrangère (bases de données indépendantes).
 * - Aucune suppression physique n'est prévue : la désactivation passe par `actif`.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("etudiants", {
      idUtilisateur: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        allowNull: false,
        autoIncrement: false,
      },
      numeroEtudiant: {
        type: Sequelize.STRING(30),
        allowNull: false,
        unique: true,
      },
      niveau: {
        type: Sequelize.STRING(10),
        allowNull: false,
      },
      filiere: {
        type: Sequelize.STRING(50),
        allowNull: false,
      },
      specialite: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      dateInscription: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      actif: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("etudiants");
  },
};
