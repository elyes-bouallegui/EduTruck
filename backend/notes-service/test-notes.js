// test-notes.js
// Quick SOAP smoke test for the Notes Service.
// Run AFTER starting the service:  node test-notes.js
//
// Prerequisites:
//   - notes-service running on port 3005
//   - authentication-service running on port 3002
//   - A valid JWT obtained by logging in as a teacher or admin
//
// Set JETON env var to a real JWT before running:
//   JETON="eyJhbGciOi..." node test-notes.js

const soap = require("soap");

const WSDL_URL = "http://localhost:3005/soap/notes?wsdl";
const JETON = process.env.JETON || "REPLACE_WITH_REAL_JWT";

(async () => {
  let client;

  try {
    client = await soap.createClientAsync(WSDL_URL);
    console.log("SOAP client created. Available operations:");
    console.log(Object.keys(client).filter((k) => typeof client[k] === "object"));
    console.log("");
  } catch (e) {
    console.error("Failed to create SOAP client:", e.message);
    process.exit(1);
  }

  // ─── 1. Create an evaluation ───────────────────────────────────
  try {
    const [res] = await client.creerEvaluationAsync({
      jeton: JETON,
      matiereId: 1,
      titre: "DS Algorithmique",
      typeEvaluation: "DS",
      bareme: 20,
      coefficient: 2,
      classe: "SI1",
      dateEvaluation: "2026-12-10",
      semestre: 1,
      anneeUniversitaire: "2026-2027",
    });
    console.log("creerEvaluation ->", JSON.stringify(res, null, 2));
  } catch (e) {
    console.error("creerEvaluation FAILED:", e.message);
  }

  // ─── 2. List evaluations ───────────────────────────────────────
  try {
    const [res] = await client.listerEvaluationsAsync({
      jeton: JETON,
      page: 1,
      limit: 5,
    });
    console.log("\nlisterEvaluations ->", JSON.stringify(res, null, 2));
  } catch (e) {
    console.error("listerEvaluations FAILED:", e.message);
  }

  // ─── 3. Enter grades in bulk ───────────────────────────────────
  try {
    const [res] = await client.saisirNotesEnMasseAsync({
      jeton: JETON,
      evaluationId: 1,
      notes: [
        { etudiantId: 10, valeur: "15" },
        { etudiantId: 11, valeur: "18" },
        { etudiantId: 12, valeur: "" },  // absent
      ],
    });
    console.log("\nsaisirNotesEnMasse ->", JSON.stringify(res, null, 2));
  } catch (e) {
    console.error("saisirNotesEnMasse FAILED:", e.message);
  }

  // ─── 4. Get student average ────────────────────────────────────
  try {
    const [res] = await client.calculerMoyenneEtudiantAsync({
      jeton: JETON,
      etudiantId: 10,
    });
    console.log("\ncalculerMoyenneEtudiant ->", JSON.stringify(res, null, 2));
  } catch (e) {
    console.error("calculerMoyenneEtudiant FAILED:", e.message);
  }

  // ─── 5. Get class ranking ──────────────────────────────────────
  try {
    const [res] = await client.obtenirClassementEtudiantsAsync({
      jeton: JETON,
      classe: "SI1",
    });
    console.log("\nobtenirClassementEtudiants ->", JSON.stringify(res, null, 2));
  } catch (e) {
    console.error("obtenirClassementEtudiants FAILED:", e.message);
  }
})();
