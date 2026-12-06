"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    // Allow incomplete profiles while students can skip the form.
    for (const [column, type] of [
      ["numeroEtudiant", Sequelize.STRING(30)],
      ["niveau", Sequelize.STRING(10)],
      ["filiere", Sequelize.STRING(50)],
      ["specialite", Sequelize.STRING(100)],
    ]) {
      await queryInterface.changeColumn("etudiants", column, {
        type,
        allowNull: true,
      });
    }

    // Rename the old column to preserve existing birth-date data.
    await queryInterface.renameColumn(
      "etudiants",
      "dateInscription",
      "dateNaissance",
    );

    await queryInterface.changeColumn("etudiants", "dateNaissance", {
      type: Sequelize.DATEONLY,
      allowNull: true,
    });

    await queryInterface.addColumn("etudiants", "etablissement", {
      type: Sequelize.STRING(100),
      allowNull: true,
    });

    await queryInterface.addColumn("etudiants", "cin", {
      type: Sequelize.STRING(8),
      allowNull: true,
    });

    await queryInterface.addColumn("etudiants", "anneeUniversitaire", {
      type: Sequelize.STRING(9),
      allowNull: true,
    });

    await queryInterface.addColumn("etudiants", "groupe", {
      type: Sequelize.STRING(10),
      allowNull: true,
    });

    await queryInterface.addColumn("etudiants", "statutAcademique", {
      type: Sequelize.ENUM("NON_RENSEIGNE", "EN_ATTENTE", "APPROUVE", "REFUSE"),
      allowNull: false,
      defaultValue: "NON_RENSEIGNE",
    });

    await queryInterface.addColumn("etudiants", "motifRefus", {
      type: Sequelize.TEXT,
      allowNull: true,
    });

    await queryInterface.addIndex("etudiants", ["cin"], {
      unique: true,
      name: "etudiants_cin_unique",
      where: {
        cin: {
          [Sequelize.Op.ne]: null,
        },
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex("etudiants", "etudiants_cin_unique");

    for (const column of [
      "etablissement",
      "cin",
      "anneeUniversitaire",
      "groupe",
      "statutAcademique",
      "motifRefus",
    ]) {
      await queryInterface.removeColumn("etudiants", column);
    }

    // Restore the original column name.
    await queryInterface.renameColumn(
      "etudiants",
      "dateNaissance",
      "dateInscription",
    );

    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS "enum_etudiants_statutAcademique";',
    );

    // Restore original NOT NULL constraints.
    for (const [column, type] of [
      ["numeroEtudiant", Sequelize.STRING(30)],
      ["niveau", Sequelize.STRING(10)],
      ["filiere", Sequelize.STRING(50)],
      ["specialite", Sequelize.STRING(100)],
      ["dateInscription", Sequelize.DATEONLY],
    ]) {
      await queryInterface.changeColumn("etudiants", column, {
        type,
        allowNull: false,
      });
    }
  },
};
