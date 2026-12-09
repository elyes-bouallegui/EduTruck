"use strict";

// Workflow de soumission / validation des notes — standalone migration for the
// Database/notes_db package.
//
// Complète la chaîne de migrations reference de notes_db pour qu'une base
// complètement neuve (initialisée via Database/notes_db/migrations/) dispose
// de toutes les colonnes et tables attendues par le runtime notes-service,
// y compris le workflow de validation introduit sur la branche `news`.
//
// Ajoute sur `evaluations` (créée par 20260101000000-create-evaluations.js) :
//   - statutValidation      VARCHAR(20) NOT NULL DEFAULT 'brouillon'
//                          (brouillon | soumis | valide | refuse)
//   - motifRefus            TEXT        (NULL sauf si refuse)
//   - traitePar             INTEGER     (id de l'administrateur)
//   - traiteLe              TIMESTAMPTZ (date de la dernière décision)
//   - soumisLe              TIMESTAMPTZ (date de la dernière soumission)
//   - commentaireSoumission TEXT        (laisssé par l'enseignant)
//
// Crée la table `decision_historique` : historique auditable des décisions
// (soumis | valide | refuse) avec acteur, motif et commentaire.
//
// SÛR : colonnes ajoutées en NULL/default sans toucher aux données existantes ;
// les évaluations existantes restent en `brouillon' (donc non visibles des
// statistiques officielles tant que l'enseignant ne les soumet pas).
// Idempotent : guards describeTable / showAllTables / showIndex.

const TABLE = "evaluations";
const HIST = "decision_historique";

module.exports = {
  async up(queryInterface, Sequelize) {
    const cols = await queryInterface.describeTable(TABLE);
    const addIfMissing = async (name, def) => {
      if (!cols[name]) await queryInterface.addColumn(TABLE, name, def);
    };

    await addIfMissing("statutValidation", {
      type: Sequelize.STRING(20),
      allowNull: false,
      defaultValue: "brouillon",
    });
    await addIfMissing("motifRefus", {
      type: Sequelize.TEXT,
      allowNull: true,
    });
    await addIfMissing("traitePar", {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
    await addIfMissing("traiteLe", {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await addIfMissing("soumisLe", {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await addIfMissing("commentaireSoumission", {
      type: Sequelize.TEXT,
      allowNull: true,
    });

    const indexes = await queryInterface.showIndex(TABLE);
    if (!indexes.some((i) => i.name === "evaluations_statut_validation_idx")) {
      await queryInterface.addIndex(TABLE, ["statutValidation"], {
        name: "evaluations_statut_validation_idx",
      });
    }

    const tables = await queryInterface.showAllTables();
    if (!tables.includes(HIST)) {
      await queryInterface.createTable(HIST, {
        id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
        },
        evaluationId: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: TABLE, key: "id" },
          onDelete: "CASCADE",
        },
        action: {
          type: Sequelize.STRING(20),
          allowNull: false,
        },
        acteurId: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        acteurRole: {
          type: Sequelize.STRING(20),
          allowNull: false,
        },
        motif: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        commentaire: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        dateAction: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.NOW,
        },
      });
      await queryInterface.addIndex(HIST, ["evaluationId"], {
        name: "decision_historique_evaluation_idx",
      });
      await queryInterface.addIndex(HIST, ["dateAction"], {
        name: "decision_historique_date_idx",
      });
    }
  },

  async down(queryInterface, Sequelize) {
    const tables = await queryInterface.showAllTables();
    if (tables.includes(HIST)) {
      await queryInterface.dropTable(HIST);
    }
    const indexes = await queryInterface.showIndex(TABLE);
    for (const name of [
      "evaluations_statut_validation_idx",
      "decision_historique_evaluation_idx",
      "decision_historique_date_idx",
    ]) {
      if (indexes.some((i) => i.name === name)) {
        await queryInterface.removeIndex(TABLE, name);
      }
    }
    const cols = await queryInterface.describeTable(TABLE);
    for (const name of [
      "commentaireSoumission",
      "soumisLe",
      "traiteLe",
      "traitePar",
      "motifRefus",
      "statutValidation",
    ]) {
      if (cols[name]) await queryInterface.removeColumn(TABLE, name);
    }
  },
};
