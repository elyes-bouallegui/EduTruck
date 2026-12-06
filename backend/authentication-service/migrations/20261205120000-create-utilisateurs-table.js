"use strict";

async function tableExists(queryInterface, tableName) {
  const tables = await queryInterface.showAllTables();
  return tables
    .map((t) => (typeof t === "string" ? t : t.tableName))
    .includes(tableName);
}

module.exports = {
  async up(queryInterface, Sequelize) {
    if (await tableExists(queryInterface, "utilisateurs")) {
      return;
    }

    await queryInterface.createTable("utilisateurs", {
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

      nom: {
        type: Sequelize.STRING(50),
        allowNull: true,
      },

      prenom: {
        type: Sequelize.STRING(50),
        allowNull: true,
      },

      classe: {
        type: Sequelize.STRING(50),
        allowNull: true,
      },

      departement: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },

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

      photoProfil: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      telephone: {
        type: Sequelize.STRING,
        allowNull: true,
        unique: true,
      },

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
      },

      dateModification: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    });
  },

  async down(queryInterface) {
    if (await tableExists(queryInterface, "utilisateurs")) {
      await queryInterface.dropTable("utilisateurs");
      await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS "enum_utilisateurs_role";',
      );
    }
  },
};
