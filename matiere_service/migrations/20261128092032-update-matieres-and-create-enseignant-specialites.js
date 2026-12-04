"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Ajouter les nouvelles colonnes
    await queryInterface.addColumn("matieres", "filiere", {
      type: Sequelize.STRING(10),
      allowNull: false,
      defaultValue: "SI",
    });

    await queryInterface.addColumn("matieres", "specialite", {
      type: Sequelize.STRING(150),
      allowNull: false,
      defaultValue: "Génie Logiciel et Systèmes d'Information (GLSI)",
    });

    // 2. Convertir les anciennes données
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

    // 3. Convertir niveau de INTEGER vers VARCHAR(2)
    await queryInterface.changeColumn("matieres", "niveau", {
      type: Sequelize.STRING(2),
      allowNull: false,
      defaultValue: "1",
    });

    // 4. Supprimer l'ancienne colonne section
    await queryInterface.removeColumn("matieres", "section");

    // 5. Ajouter l'index unique des matières
    await queryInterface.addIndex(
      "matieres",
      ["nom_matiere", "niveau", "filiere", "specialite"],
      {
        name: "matieres_nom_matiere_niveau_filiere_specialite",
        unique: true,
      },
    );

    // 6. Créer la table des spécialités des enseignants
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

    // 7. Empêcher les doublons
    await queryInterface.addIndex(
      "enseignant_specialites",
      ["enseignantId", "specialite"],
      {
        name: "enseignant_specialites_enseignant_id_specialite",
        unique: true,
      },
    );
  },

  async down(queryInterface, Sequelize) {
    // Supprimer la table des spécialités
    await queryInterface.dropTable("enseignant_specialites");

    // Supprimer l'index des matières
    await queryInterface.removeIndex(
      "matieres",
      "matieres_nom_matiere_niveau_filiere_specialite",
    );

    // Restaurer l'ancienne colonne section
    await queryInterface.addColumn("matieres", "section", {
      type: Sequelize.STRING(10),
      allowNull: true,
    });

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
    await queryInterface.removeColumn("matieres", "filiere");
    await queryInterface.removeColumn("matieres", "specialite");

    // Restaurer l'index unique de l'ancien modèle
    await queryInterface.addIndex(
      "matieres",
      ["nom_matiere", "niveau", "section"],
      {
        name: "matieres_nom_matiere_niveau_section",
        unique: true,
      },
    );
  },
};
