"use strict";

/**
 * Seed the `notes` table — 3 exact records from the actual database.
 * id=1: evaluationId=1, etudiantId=10, valeur=15, commentaire="Très bon travail"
 * id=2: evaluationId=1, etudiantId=11, valeur=18, commentaire=NULL
 * id=3: evaluationId=1, etudiantId=12, valeur=NULL, commentaire=NULL
 *
 * @type {import('sequelize-cli').Seeder}
 */

const EVALUATION_ID = 1;

const NOTES = [
  { id: 1, evaluationId: EVALUATION_ID, etudiantId: 10, valeur: 15, commentaire: "Très bon travail" },
  { id: 2, evaluationId: EVALUATION_ID, etudiantId: 11, valeur: 18, commentaire: null },
  { id: 3, evaluationId: EVALUATION_ID, etudiantId: 12, valeur: null, commentaire: null },
];

async function up(queryInterface) {
  const now = new Date();
  let inserted = 0, skipped = 0;
  for (const n of NOTES) {
    const [byId] = await queryInterface.sequelize.query(`SELECT id FROM notes WHERE id = $1`, { bind: [n.id] });
    if (byId.length > 0) { skipped++; continue; }
    const [byUnique] = await queryInterface.sequelize.query(`SELECT id FROM notes WHERE "evaluationId" = $1 AND "etudiantId" = $2`, { bind: [n.evaluationId, n.etudiantId] });
    if (byUnique.length > 0) { skipped++; continue; }
    await queryInterface.bulkInsert("notes", [{ ...n, createdAt: now, updatedAt: now }]);
    inserted++;
  }
  try { await queryInterface.sequelize.query(`SELECT setval(pg_get_serial_sequence('notes', 'id'), COALESCE((SELECT MAX(id) FROM notes), 0), true);`); } catch (e) { if (!/pg_get_serial_sequence|does not exist/i.test(e.message)) throw e; }
  console.log(`[seed-notes] inserted=${inserted} skipped=${skipped} target_total=${NOTES.length}`);
}

async function down(queryInterface) {
  const ids = NOTES.map((n) => n.id);
  await queryInterface.sequelize.query(`DELETE FROM notes WHERE id = ANY($1::int[])`, { bind: [ids] });
  try { await queryInterface.sequelize.query(`SELECT setval(pg_get_serial_sequence('notes', 'id'), COALESCE((SELECT MAX(id) FROM notes), 0), true);`); } catch (e) { if (!/pg_get_serial_sequence|does not exist/i.test(e.message)) throw e; }
}

module.exports = { up, down };
