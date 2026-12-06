"use strict";

// Replaces the free-text `classe` of evaluations by the four academic fields
// (niveau, filiere, specialite, groupe).
//
// SAFE STRATEGY (no data loss):
//   - the four columns are ADDED as nullable;
//   - `classe` is KEPT (made nullable so that new evaluations no longer need it) and is never
//     modified or dropped;
//   - existing rows are NOT converted automatically: `classe` is free text (STRING(50)) with no
//     defined format, and it cannot yield `specialite` (several per filiere, e.g. EEA) nor
//     `groupe` at all. Legacy rows keep NULL in the four columns until a teacher/admin completes
//     them with modifierEvaluation (or an explicit mapping is applied with SQL).
//
// Idempotent: server.js runs sequelize.sync({ alter }) which may already have added the columns.

const TABLE = "evaluations";

module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable(TABLE);

    const addIfMissing = async (name, type) => {
      if (!columns[name])
        await queryInterface.addColumn(TABLE, name, { type, allowNull: true });
    };
    await addIfMissing("niveau", Sequelize.STRING(10));
    await addIfMissing("filiere", Sequelize.STRING(50));
    await addIfMissing("specialite", Sequelize.STRING(100));
    await addIfMissing("groupe", Sequelize.STRING(10));

    await queryInterface.changeColumn(TABLE, "classe", {
      type: Sequelize.STRING(50),
      allowNull: true,
    });

    // Report what still needs a decision so the operator can map it consciously.
    const [legacy] = await queryInterface.sequelize.query(
      `SELECT classe, COUNT(*)::int AS evaluations
         FROM ${TABLE}
        WHERE niveau IS NULL AND classe IS NOT NULL
        GROUP BY classe ORDER BY classe`,
    );
    if (legacy.length > 0) {
      console.warn(
        `[migration] ${legacy.reduce((n, r) => n + r.evaluations, 0)} legacy evaluation(s) have no academic group yet. Distinct legacy classe values:`,
      );
      console.table(legacy);
    }
  },

  async down(queryInterface) {
    // Keep the legacy column usable: rows created after the migration have no `classe`.
    await queryInterface.sequelize.query(
      `UPDATE ${TABLE}
          SET classe = LEFT(CONCAT_WS(' ', niveau, filiere, specialite, groupe), 50)
        WHERE classe IS NULL`,
    );
    const columns = await queryInterface.describeTable(TABLE);
    for (const name of ["groupe", "specialite", "filiere", "niveau"]) {
      if (columns[name]) await queryInterface.removeColumn(TABLE, name);
    }
    // `classe` is intentionally left nullable: restoring NOT NULL could fail on existing rows.
  },
};
