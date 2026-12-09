"use strict";

/**
 * Seed the `enseignant_matieres` table for the EduTruck matiere_service.
 *
 * @type {import('sequelize-cli').Seeder}
 */

const GLSI = "Génie Logiciel et Systèmes d'Information (GLSI)";
const EMB = "Systèmes embarqués et Internet des objets";
const TELECOM = "Télécommunications";

const ASSIGNMENTS = [
  { enseignantId: 2, matiere: "Algorithmique", niveau: "1", filiere: "SI", specialite: GLSI, isResponsable: true, isTP: false, isCoEnseignant: false },
  { enseignantId: 2, matiere: "Base de données", niveau: "1", filiere: "SI", specialite: GLSI, isResponsable: false, isTP: false, isCoEnseignant: true },
  { enseignantId: 2, matiere: "Réseaux", niveau: "1", filiere: "SI", specialite: GLSI, isResponsable: false, isTP: true, isCoEnseignant: false },
  { enseignantId: 2, matiere: "Programmation orientée objet", niveau: "2", filiere: "SI", specialite: GLSI, isResponsable: true, isTP: false, isCoEnseignant: false },
  { enseignantId: 2, matiere: "Conception UML", niveau: "2", filiere: "SI", specialite: GLSI, isResponsable: false, isTP: true, isCoEnseignant: false },
  { enseignantId: 2, matiere: "Génie logiciel", niveau: "3", filiere: "SI", specialite: GLSI, isResponsable: true, isTP: false, isCoEnseignant: false },
  { enseignantId: 3, matiere: "Systèmes embarqués", niveau: "1", filiere: "ISI", specialite: EMB, isResponsable: true, isTP: false, isCoEnseignant: false },
  { enseignantId: 3, matiere: "Internet des objets", niveau: "1", filiere: "ISI", specialite: EMB, isResponsable: false, isTP: true, isCoEnseignant: false },
  { enseignantId: 3, matiere: "Microcontrôleurs", niveau: "2", filiere: "ISI", specialite: EMB, isResponsable: true, isTP: false, isCoEnseignant: false },
  { enseignantId: 3, matiere: "Systèmes temps réel", niveau: "3", filiere: "ISI", specialite: EMB, isResponsable: true, isTP: false, isCoEnseignant: false },
  { enseignantId: 4, matiere: "Télécommunications numériques", niveau: "1", filiere: "TIC", specialite: TELECOM, isResponsable: true, isTP: false, isCoEnseignant: false },
  { enseignantId: 4, matiere: "Traitement du signal", niveau: "2", filiere: "TIC", specialite: TELECOM, isResponsable: true, isTP: false, isCoEnseignant: false },
];

async function up(queryInterface) {
  const now = new Date();
  let inserted = 0, skipped = 0, notFound = 0;
  for (const a of ASSIGNMENTS) {
    const [matiereRows] = await queryInterface.sequelize.query(
      `SELECT id FROM matieres WHERE nom_matiere = $1 AND niveau = $2 AND filiere = $3 AND specialite = $4`,
      { bind: [a.matiere, a.niveau, a.filiere, a.specialite] },
    );
    if (matiereRows.length === 0) { notFound++; continue; }
    const matiereId = matiereRows[0].id;
    const [existing] = await queryInterface.sequelize.query(
      `SELECT id FROM enseignant_matieres WHERE "enseignantId" = $1 AND "matiereId" = $2`,
      { bind: [a.enseignantId, matiereId] },
    );
    if (existing.length > 0) { skipped++; continue; }
    await queryInterface.bulkInsert("enseignant_matieres", [{ enseignantId: a.enseignantId, matiereId, isResponsable: a.isResponsable, isTP: a.isTP, isCoEnseignant: a.isCoEnseignant, createdAt: now }]);
    inserted++;
  }
  console.log(`[seed-enseignant-matieres] inserted=${inserted} skipped=${skipped} not_found=${notFound} target_total=${ASSIGNMENTS.length}`);
}

async function down(queryInterface) {
  for (const a of ASSIGNMENTS) {
    const [matiereRows] = await queryInterface.sequelize.query(
      `SELECT id FROM matieres WHERE nom_matiere = $1 AND niveau = $2 AND filiere = $3 AND specialite = $4`,
      { bind: [a.matiere, a.niveau, a.filiere, a.specialite] },
    );
    if (matiereRows.length === 0) continue;
    await queryInterface.sequelize.query(
      `DELETE FROM enseignant_matieres WHERE "enseignantId" = $1 AND "matiereId" = $2`,
      { bind: [a.enseignantId, matiereRows[0].id] },
    );
  }
}

module.exports = { up, down };
