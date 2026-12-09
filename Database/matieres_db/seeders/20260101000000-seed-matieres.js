"use strict";

/**
 * Seed the `matieres` table for the EduTruck matiere_service.
 *
 * @type {import('sequelize-cli').Seeder}
 */

const GLSI = "Génie Logiciel et Systèmes d'Information (GLSI)";
const EMB = "Systèmes embarqués et Internet des objets";
const MAT = "Matériaux d'ingénierie et techniques d'industrialisation";
const ELEC = "Systèmes électriques et énergies renouvelables";

const MATIERES = [
  { nom_matiere: "Algorithmique", coefficient: 3, niveau: "1", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Base de données", coefficient: 3, niveau: "1", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Réseaux", coefficient: 2, niveau: "1", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Programmation Web", coefficient: 2, niveau: "1", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Systèmes d'exploitation", coefficient: 2, niveau: "1", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Mathématiques appliquées", coefficient: 2, niveau: "1", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Anglais technique", coefficient: 1, niveau: "1", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Systèmes embarqués", coefficient: 3, niveau: "1", filiere: "ISI", specialite: EMB },
  { nom_matiere: "Internet des objets", coefficient: 2, niveau: "1", filiere: "ISI", specialite: EMB },
  { nom_matiere: "Télécommunications numériques", coefficient: 3, niveau: "1", filiere: "TIC", specialite: "Télécommunications" },
  { nom_matiere: "Productique industrielle", coefficient: 2, niveau: "1", filiere: "GM", specialite: "Productique" },
  { nom_matiere: "Électronique de puissance", coefficient: 3, niveau: "1", filiere: "EEA", specialite: "Électronique" },
  { nom_matiere: "Matériaux composites", coefficient: 2, niveau: "M", filiere: "MPGM", specialite: MAT },
  { nom_matiere: "Systèmes électriques", coefficient: 3, niveau: "M", filiere: "MPGE", specialite: ELEC },
  { nom_matiere: "Nanomatériaux", coefficient: 3, niveau: "M", filiere: "MRNE", specialite: "Nanomatériaux" },
  { nom_matiere: "Électronique embarquée avancée", coefficient: 2, niveau: "M", filiere: "MRNE", specialite: "Électronique embarquée" },
  { nom_matiere: "Programmation orientée objet", coefficient: 3, niveau: "2", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Conception UML", coefficient: 2, niveau: "2", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Systèmes d'information", coefficient: 2, niveau: "2", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Probabilités et statistiques", coefficient: 2, niveau: "2", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Microcontrôleurs", coefficient: 3, niveau: "2", filiere: "ISI", specialite: EMB },
  { nom_matiere: "Capteurs et acquisition", coefficient: 2, niveau: "2", filiere: "ISI", specialite: EMB },
  { nom_matiere: "Traitement du signal", coefficient: 3, niveau: "2", filiere: "TIC", specialite: "Télécommunications" },
  { nom_matiere: "Automatique linéaire", coefficient: 3, niveau: "2", filiere: "EEA", specialite: "Automatique" },
  { nom_matiere: "Génie logiciel", coefficient: 3, niveau: "3", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Développement mobile", coefficient: 3, niveau: "3", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Architecture des SI", coefficient: 2, niveau: "3", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Projet de fin d'études", coefficient: 5, niveau: "3", filiere: "SI", specialite: GLSI },
  { nom_matiere: "Systèmes temps réel", coefficient: 3, niveau: "3", filiere: "ISI", specialite: EMB },
  { nom_matiere: "Objets connectés avancés", coefficient: 2, niveau: "3", filiere: "ISI", specialite: EMB },
  { nom_matiere: "Fabrication assistée par ordinateur", coefficient: 3, niveau: "3", filiere: "GM", specialite: "Productique" },
  { nom_matiere: "Machines électriques", coefficient: 3, niveau: "3", filiere: "EEA", specialite: "Électrotechnique" },
  { nom_matiere: "Procédés de fabrication avancés", coefficient: 3, niveau: "M", filiere: "MPGM", specialite: MAT },
  { nom_matiere: "Gestion de la production", coefficient: 2, niveau: "M", filiere: "MPGM", specialite: MAT },
  { nom_matiere: "Énergies renouvelables", coefficient: 3, niveau: "M", filiere: "MPGE", specialite: ELEC },
  { nom_matiere: "Réseaux électriques intelligents", coefficient: 2, niveau: "M", filiere: "MPGE", specialite: ELEC },
  { nom_matiere: "Nanostructures et caractérisation", coefficient: 3, niveau: "M", filiere: "MRNE", specialite: "Nanomatériaux" },
  { nom_matiere: "Méthodologie de la recherche", coefficient: 2, niveau: "M", filiere: "MRNE", specialite: "Nanomatériaux" },
  { nom_matiere: "Systèmes embarqués communicants", coefficient: 3, niveau: "M", filiere: "MRNE", specialite: "Électronique embarquée" },
];

async function up(queryInterface) {
  const now = new Date();
  let inserted = 0;
  let skipped = 0;

  for (const m of MATIERES) {
    const [rows] = await queryInterface.sequelize.query(
      `SELECT id FROM matieres WHERE nom_matiere = $1 AND niveau = $2 AND filiere = $3 AND specialite = $4`,
      { bind: [m.nom_matiere, m.niveau, m.filiere, m.specialite] },
    );
    if (rows.length > 0) { skipped++; continue; }
    await queryInterface.bulkInsert("matieres", [{ ...m, description: null, createdAt: now, updatedAt: now }]);
    inserted++;
  }
  console.log(`[seed-matieres] inserted=${inserted} skipped=${skipped} target_total=${MATIERES.length}`);
}

async function down(queryInterface) {
  for (const m of MATIERES) {
    await queryInterface.sequelize.query(
      `DELETE FROM matieres WHERE nom_matiere = $1 AND niveau = $2 AND filiere = $3 AND specialite = $4`,
      { bind: [m.nom_matiere, m.niveau, m.filiere, m.specialite] },
    );
  }
}

module.exports = { up, down };
