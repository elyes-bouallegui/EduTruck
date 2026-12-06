require("dotenv").config();

const sequelize = require("../src/config/config");
const { Evaluation, Note } = require("../src/models");

const EVALUATIONS = [
  {
    matiereId: 2,
    enseignantId: 23,
    classe: "Classe-Test",
    titre: "DS Base de données",
    typeEvaluation: "DS",
    bareme: 20,
    coefficient: 1,
    dateEvaluation: "2026-11-15",
    semestre: 1,
    anneeUniversitaire: "2026-2027",
    notes: [
      { etudiantId: 27, valeur: 15.5, commentaire: "Bon travail" },
      { etudiantId: 28, valeur: 13.0, commentaire: null },
      { etudiantId: 29, valeur: 17.25, commentaire: "Très bien" },
    ],
  },
  {
    matiereId: 3,
    enseignantId: 23,
    classe: "Classe-Test",
    titre: "TP Réseaux",
    typeEvaluation: "TP",
    bareme: 20,
    coefficient: 1,
    dateEvaluation: "2026-11-22",
    semestre: 1,
    anneeUniversitaire: "2026-2027",
    notes: [
      { etudiantId: 27, valeur: 16.0, commentaire: null },
      { etudiantId: 28, valeur: 14.5, commentaire: null },
      { etudiantId: 29, valeur: null, commentaire: "Absent" },
    ],
  },
];

async function seed() {
  try {
    await sequelize.authenticate();
    console.log("Database connected.");

    let evalCreated = 0;
    let noteCreated = 0;

    for (const item of EVALUATIONS) {
      const { notes, ...evalData } = item;
      const [evaluation, isNewEval] = await Evaluation.findOrCreate({
        where: {
          matiereId: evalData.matiereId,
          classe: evalData.classe,
          titre: evalData.titre,
          typeEvaluation: evalData.typeEvaluation,
          dateEvaluation: evalData.dateEvaluation,
        },
        defaults: evalData,
      });
      if (isNewEval) evalCreated++;

      for (const n of notes) {
        const [, isNewNote] = await Note.findOrCreate({
          where: {
            evaluationId: evaluation.id,
            etudiantId: n.etudiantId,
          },
          defaults: {
            valeur: n.valeur,
            commentaire: n.commentaire,
          },
        });
        if (isNewNote) noteCreated++;
      }
    }

    console.log(
      `Evaluations: ${evalCreated} créée(s), ${EVALUATIONS.length - evalCreated} déjà présente(s).`,
    );
    console.log(`Notes: ${noteCreated} créée(s).`);
  } catch (error) {
    console.error("Seeder failed:", error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seed();
