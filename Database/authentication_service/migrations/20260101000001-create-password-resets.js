"use strict";

/**
 * Create the `password_resets` table for the EduTruck authentication_service.
 *
 * Stores ONLY the SHA-256 hash of password reset tokens.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "password_resets",
      {
        idReset: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        idUtilisateur: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: {
            model: "utilisateurs",
            key: "idUtilisateur",
          },
          onDelete: "CASCADE",
          onUpdate: "CASCADE",
        },
        jetonHash: {
          type: Sequelize.STRING(64),
          allowNull: false,
          unique: true,
        },
        dateExpiration: {
          type: Sequelize.DATE,
          allowNull: false,
        },
        utilise: {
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
    await queryInterface.dropTable("password_resets");
  },
};
