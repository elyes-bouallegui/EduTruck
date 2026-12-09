"use strict";

/**
 * Seed the `enseignant_specialites` table for the EduTruck matiere_service.
 *
 * @type {import('sequelize-cli').Seeder}
 */

const GLSI = "Génie Logiciel et Systèmes d'Information (GLSI)";
const EMB = "Systèmes embarqués et Internet des objets";
const TELECOM = "Télécommunications";

const ENSEIGNANT_SPECIALITES = [
  { enseignantId: 2, specialite: GLSI },
  { enseignantId: 3, specialite: EMB },
  { enseignantId: 4, specialite: TELECOM },
];

async function up(queryInterface) {
  let inserted = 0;
  let skipped = 0;
  for (const row of ENSEIGNANT_SPECIALITES) {
    const [rows] = await queryInterface.sequelize.query(
      `SELECT id FROM enseignant_specialites WHERE "enseignantId" = $1 AND specialite = $2`,
      { bind: [row.enseignantId, row.specialite] },
    );
    if (rows.length > 0) { skipped++; continue; }
    await queryInterface.bulkInsert("enseignant_specialites", [row]);
    inserted++;
  }
  console.log(`[seed-enseignant-specialites] inserted=${inserted} skipped=${skipped} target_total=${ENSEIGNANT_SPECIALITES.length}`);
}

async function down(queryInterface) {
  for (const row of ENSEIGNANT_SPECIALITES) {
    await queryInterface.sequelize.query(
      `DELETE FROM enseignant_specialites WHERE "enseignantId" = $1 AND specialite = $2`,
      { bind: [row.enseignantId, row.specialite] },
    );
  }
}

module.exports = { up, down };
