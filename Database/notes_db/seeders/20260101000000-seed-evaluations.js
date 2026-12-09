"use strict";

/**
 * Seed the `evaluations` table — 1 exact record from the actual database.
 * id=1, matiereId=1, enseignantId=18, titre="DS Algorithmique",
 * typeEvaluation="DS", bareme=20, coefficient=2, dateEvaluation="2026-12-10",
 * semestre=1, anneeUniversitaire="2026-2027", all academic fields NULL.
 *
 * @type {import('sequelize-cli').Seeder}
 */

const EVALUATION = {
  id: 1, matiereId: 1, enseignantId: 18, titre: "DS Algorithmique",
  typeEvaluation: "DS", bareme: 20, coefficient: 2, dateEvaluation: "2026-12-10",
  semestre: 1, anneeUniversitaire: "2026-2027",
  niveau: null, filiere: null, specialite: null, groupe: null,
};

async function up(queryInterface) {
  const now = new Date();
  const [existing] = await queryInterface.sequelize.query(`SELECT id FROM evaluations WHERE id = $1`, { bind: [EVALUATION.id] });
  if (existing.length > 0) { console.log(`[seed-evaluations] evaluation id=${EVALUATION.id} already exists; skipped.`); return; }
  await queryInterface.bulkInsert("evaluations", [{ ...EVALUATION, createdAt: now, updatedAt: now }]);
  try { await queryInterface.sequelize.query(`SELECT setval(pg_get_serial_sequence('evaluations', 'id'), COALESCE((SELECT MAX(id) FROM evaluations), 0), true);`); } catch (e) { if (!/pg_get_serial_sequence|does not exist/i.test(e.message)) throw e; }
  console.log(`[seed-evaluations] inserted 1 evaluation (id=${EVALUATION.id}, titre="${EVALUATION.titre}", enseignantId=${EVALUATION.enseignantId}).`);
}

async function down(queryInterface) {
  await queryInterface.sequelize.query(`DELETE FROM evaluations WHERE id = $1`, { bind: [EVALUATION.id] });
  try { await queryInterface.sequelize.query(`SELECT setval(pg_get_serial_sequence('evaluations', 'id'), COALESCE((SELECT MAX(id) FROM evaluations), 0), true);`); } catch (e) { if (!/pg_get_serial_sequence|does not exist/i.test(e.message)) throw e; }
}

module.exports = { up, down };
