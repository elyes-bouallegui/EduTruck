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
    const matiereCols = await queryInterface.describeTable("matieres");

    // 1. Ajouter les nouvelles colonnes
    if (!matiereCols.filiere) {
      await queryInterface.addColumn("matieres", "filiere", {
        type: Sequelize.STRING(10),
        allowNull: false,
        defaultValue: "SI",
      });
    }

    if (!matiereCols.specialite) {
      await queryInterface.addColumn("matieres", "specialite", {
        type: Sequelize.STRING(150),
        allowNull: false,
        defaultValue: "Génie Logiciel et Systèmes d'Information (GLSI)",
      });
    }

    // 2. Convertir les anciennes données (si la colonne section existe encore)
    if (matiereCols.section) {
      await queryInterface.sequelize.query(`
        UPDATE matieres
        SET filiere = 'ISI',
            specialite = 'Systèmes embarqués et Internet des objets'
        WHERE section = 'ISI';
      `);

      await queryInterface.sequelize.query(`
        UPDATE matieres
        SET filiere = 'SI',
            specialite = 'Génie Logiciel et Systèmes d''Information (GLSI)'
        WHERE section = 'GLSI';
      `);
    }

    // 3. Convertir niveau de INTEGER vers VARCHAR(2)
    if (
      matiereCols.niveau &&
      !String(matiereCols.niveau.type).toUpperCase().includes("CHARACTER VARYING")
    ) {
      await queryInterface.changeColumn("matieres", "niveau", {
        type: Sequelize.STRING(2),
        allowNull: false,
        defaultValue: "1",
      });
    }

    // 4. Supprimer l'ancienne colonne section
    if (matiereCols.section) {
      await queryInterface.removeColumn("matieres", "section");
    }

    // 5. Ajouter l'index unique des matières
    if (
      !(await indexExists(
        queryInterface,
        "matieres",
        "matieres_nom_matiere_niveau_filiere_specialite",
      ))
    ) {
      await queryInterface.addIndex(
        "matieres",
        ["nom_matiere", "niveau", "filiere", "specialite"],
        {
          name: "matieres_nom_matiere_niveau_filiere_specialite",
          unique: true,
        },
      );
    }

    // 6. Créer la table des spécialités des enseignants
    if (!(await tableExists(queryInterface, "enseignant_specialites"))) {
      await queryInterface.createTable("enseignant_specialites", {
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

        specialite: {
          type: Sequelize.STRING(150),
          allowNull: false,
        },
      });
    }

    // 7. Empêcher les doublons
    if (
      !(await indexExists(
        queryInterface,
        "enseignant_specialites",
        "enseignant_specialites_enseignant_id_specialite",
      ))
    ) {
      await queryInterface.addIndex(
        "enseignant_specialites",
        ["enseignantId", "specialite"],
        {
          name: "enseignant_specialites_enseignant_id_specialite",
          unique: true,
        },
      );
    }
  },

  async down(queryInterface, Sequelize) {
    // Supprimer la table des spécialités
    if (await tableExists(queryInterface, "enseignant_specialites")) {
      await queryInterface.dropTable("enseignant_specialites");
    }

    // Supprimer l'index des matières
    if (
      await indexExists(
        queryInterface,
        "matieres",
        "matieres_nom_matiere_niveau_filiere_specialite",
      )
    ) {
      await queryInterface.removeIndex(
        "matieres",
        "matieres_nom_matiere_niveau_filiere_specialite",
      );
    }

    const matiereCols = await queryInterface.describeTable("matieres");

    // Restaurer l'ancienne colonne section
    if (!matiereCols.section) {
      await queryInterface.addColumn("matieres", "section", {
        type: Sequelize.STRING(10),
        allowNull: true,
      });
    }

    // Restaurer les anciennes valeurs de section
    await queryInterface.sequelize.query(`
      UPDATE matieres
      SET section = 'GLSI'
      WHERE specialite =
        'Génie Logiciel et Systèmes d''Information (GLSI)';
    `);

    await queryInterface.sequelize.query(`
      UPDATE matieres
      SET section = 'ISI'
      WHERE filiere = 'ISI';
    `);

    // Restaurer le niveau entier
    // Le niveau M n'existait pas dans l'ancien modèle.
    await queryInterface.sequelize.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM matieres WHERE niveau = 'M'
        ) THEN
          RAISE EXCEPTION
            'Cannot rollback: Master-level subjects exist.';
        END IF;
      END $$;
    `);

    await queryInterface.changeColumn("matieres", "niveau", {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 1,
    });

    // Supprimer les nouvelles colonnes
    if (matiereCols.filiere) {
      await queryInterface.removeColumn("matieres", "filiere");
    }
    if (matiereCols.specialite) {
      await queryInterface.removeColumn("matieres", "specialite");
    }

    // Restaurer l'index unique de l'ancien modèle
    if (
      !(await indexExists(
        queryInterface,
        "matieres",
        "matieres_nom_matiere_niveau_section",
      ))
    ) {
      await queryInterface.addIndex(
        "matieres",
        ["nom_matiere", "niveau", "section"],
        {
          name: "matieres_nom_matiere_niveau_section",
          unique: true,
        },
      );
    }
  },
};
