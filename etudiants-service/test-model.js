const Etudiant = require("./src/models/Etudiant");

async function test() {
  const validStudent = Etudiant.build({
    idUtilisateur: 17,
    numeroEtudiant: "ET-2026-0142",
    niveau: "2",
    filiere: "SI",
    specialite: "Génie Logiciel et Systèmes d'Information (GLSI)",
    dateInscription: "2026-09-01",
  });

  try {
    await validStudent.validate();
    console.log("Valid student: PASSED");
  } catch (error) {
    console.log("Valid student: FAILED", error.message);
  }

  const invalidStudent = Etudiant.build({
    idUtilisateur: 19,
    numeroEtudiant: "ET-2026-0143",
    niveau: "M",
    filiere: "SI",
    specialite: "Génie Logiciel et Systèmes d'Information (GLSI)",
    dateInscription: "2026-09-01",
  });

  try {
    await invalidStudent.validate();
    console.log("Invalid student: FAILED (should be rejected)");
  } catch (error) {
    console.log("Invalid student: PASSED (correctly rejected)");
    console.log(error.message);
  }
}

test();
