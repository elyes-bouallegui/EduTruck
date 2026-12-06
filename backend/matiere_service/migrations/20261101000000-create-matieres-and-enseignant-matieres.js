"use strict";

async function tableExists(queryInterface, tableName) {
  const tables = await queryInterface.showAllTables();
  return tables
    .map((t) => (typeof t === "string" ? t : t.tableName))
    .includes(tableName);
}

module.exports = {
  async up(queryInterface, Sequelize) {
    if (!(await tableExists(queryInterface, "matieres"))) {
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
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 1,
        },
        section: {
          type: Sequelize.STRING(10),
          allowNull: true,
        },
        createdAt: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn("NOW"),
        },
        updatedAt: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn("NOW"),
        },
      });
    }

    if (!(await tableExists(queryInterface, "enseignant_matieres"))) {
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
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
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
          defaultValue: Sequelize.fn("NOW"),
        },
      });
    }
  },

  async down(queryInterface) {
    if (await tableExists(queryInterface, "enseignant_matieres")) {
      await queryInterface.dropTable("enseignant_matieres");
    }
    if (await tableExists(queryInterface, "matieres")) {
      await queryInterface.dropTable("matieres");
    }
  },
};
