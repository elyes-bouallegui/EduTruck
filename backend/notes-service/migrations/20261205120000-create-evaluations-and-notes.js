"use strict";

async function tableExists(queryInterface, tableName) {
  const tables = await queryInterface.showAllTables();
  return tables
    .map((t) => (typeof t === "string" ? t : t.tableName))
    .includes(tableName);
}

async function indexExists(queryInterface, tableName, indexName) {
  const indexes = await queryInterface.showIndex(tableName);
  return indexes.some((idx) => idx.name === indexName);
}

module.exports = {
  async up(queryInterface, Sequelize) {
    if (!(await tableExists(queryInterface, "evaluations"))) {
      await queryInterface.createTable("evaluations", {
        id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        matiereId: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        enseignantId: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        classe: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        titre: {
          type: Sequelize.STRING(100),
          allowNull: false,
        },
        typeEvaluation: {
          type: Sequelize.ENUM("DS", "EXAMEN", "TP", "ORAL"),
          allowNull: false,
        },
        bareme: {
          type: Sequelize.DECIMAL(5, 2),
          allowNull: false,
        },
        coefficient: {
          type: Sequelize.DECIMAL(5, 2),
          allowNull: false,
        },
        dateEvaluation: {
          type: Sequelize.DATEONLY,
          allowNull: false,
        },
        semestre: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        anneeUniversitaire: {
          type: Sequelize.STRING(9),
          allowNull: false,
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
    }

    if (!(await tableExists(queryInterface, "notes"))) {
      await queryInterface.createTable("notes", {
        id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        evaluationId: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: {
            model: "evaluations",
            key: "id",
          },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
        },
        etudiantId: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        valeur: {
          type: Sequelize.DECIMAL(5, 2),
          allowNull: true,
          defaultValue: null,
        },
        commentaire: {
          type: Sequelize.TEXT,
          allowNull: true,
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
    }

    if (
      !(await indexExists(
        queryInterface,
        "notes",
        "notes_evaluation_id_etudiant_id",
      ))
    ) {
      await queryInterface.addIndex("notes", ["evaluationId", "etudiantId"], {
        name: "notes_evaluation_id_etudiant_id",
        unique: true,
      });
    }
  },

  async down(queryInterface) {
    if (await tableExists(queryInterface, "notes")) {
      await queryInterface.dropTable("notes");
    }
    if (await tableExists(queryInterface, "evaluations")) {
      await queryInterface.dropTable("evaluations");
      await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS "enum_evaluations_typeEvaluation";',
      );
    }
  },
};
