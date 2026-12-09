"use strict";

/**
 * Seed the `etudiants` table for the EduTruck etudiants-service.
 *
 * The live `student_db.etudiants` table contains ZERO records.
 *
 * This seeder inserts ZERO records by default. It does NOT invent demo
 * students. The `etudiants` table is left empty after seeding, matching
 * the actual production state.
 *
 * @type {import('sequelize-cli').Seeder}
 */

async function up(queryInterface) {
  console.log("");
  console.log("============================================================");
  console.log("  [seed-etudiants] ZERO records inserted.");
  console.log("  The etudiants table is intentionally left empty.");
  console.log("  This matches the actual production state (0 records).");
  console.log("============================================================");
  console.log("");
}

async function down(queryInterface) {
  console.log("[seed-etudiants] down() called — no action (seeder inserted 0 records).");
}

module.exports = { up, down };
