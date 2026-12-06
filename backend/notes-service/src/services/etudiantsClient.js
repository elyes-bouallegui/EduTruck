const soap = require("soap");
const { GROUP_FIELDS, hasGroup } = require("../utils/academicGroup");

const WSDL_URL =
  process.env.ETUDIANTS_SERVICE_WSDL ||
  "http://localhost:3006/soap/etudiants?wsdl";
const ENDPOINT = WSDL_URL.replace(/\?wsdl$/i, "");
const TIMEOUT_MS = Number(process.env.ETUDIANTS_SERVICE_TIMEOUT_MS) || 8000;

let clientPromise = null;
const getClient = () => {
  if (!clientPromise) {
    clientPromise = soap
      .createClientAsync(
        WSDL_URL,
        { wsdl_options: { timeout: TIMEOUT_MS } },
        ENDPOINT,
      )
      .catch((error) => {
        clientPromise = null; // allow a retry on the next call
        throw error;
      });
  }
  return clientPromise;
};

const asBool = (value) => value === true || String(value) === "true";
const asToken = (jeton) => (typeof jeton === "string" ? jeton : "");
const groupArgs = (group) =>
  Object.fromEntries(GROUP_FIELDS.map((f) => [f, group?.[f] ?? ""]));

const UNAVAILABLE = {
  success: false,
  message: "Students service unavailable. Please try again later.",
};

// Reasons returned by etudiants-service for a student that cannot receive a grade.
const MOTIF_MESSAGES = {
  INTROUVABLE: "student not found",
  INACTIF: "student is inactive",
  NON_APPROUVE: "academic profile is not approved",
  NON_CORRESPONDANT: "academic profile does not match the evaluation's group",
};

// Asks etudiants-service whether niveau/filiere/specialite/groupe is a valid academic group.
// Returns null if valid, otherwise a failure response ready to be returned by a controller.
const ensureValidGroup = async (jeton, group) => {
  try {
    const client = await getClient();
    const [result] = await client.verifierGroupeAcademiqueAsync(
      { jeton: asToken(jeton), ...groupArgs(group) },
      { timeout: TIMEOUT_MS },
    );
    if (result && asBool(result.success)) return null;
    return {
      success: false,
      message: `Invalid academic group: ${result?.message || "rejected by students service."}`,
    };
  } catch (error) {
    console.error("Etudiants service group check failed:", error.message);
    return { ...UNAVAILABLE };
  }
};

// Returns { results: Map(etudiantId -> { eligible, motif }) } or { failure }.
// Fails closed: a missing result for a requested id is a failure, never an implicit "eligible".
const checkStudents = async (jeton, group, etudiantIds) => {
  try {
    const client = await getClient();
    const [result] = await client.verifierAppartenanceEtudiantsAsync(
      { jeton: asToken(jeton), ...groupArgs(group), etudiantIds },
      { timeout: TIMEOUT_MS },
    );
    if (!result || !asBool(result.success)) {
      return {
        failure: {
          success: false,
          message: `Student verification refused: ${result?.message || "rejected by students service."}`,
        },
      };
    }
    const results = new Map();
    for (const r of [].concat(result.resultats || [])) {
      results.set(Number(r.idUtilisateur), {
        eligible: asBool(r.eligible),
        motif: String(r.motif || ""),
      });
    }
    if (etudiantIds.some((id) => !results.has(Number(id)))) {
      return {
        failure: {
          success: false,
          message:
            "Incomplete answer from students service. Nothing was saved.",
        },
      };
    }
    return { results };
  } catch (error) {
    console.error("Etudiants service student check failed:", error.message);
    return { failure: { ...UNAVAILABLE } };
  }
};

const describeProblems = (problems) => {
  const shown = problems
    .slice(0, 10)
    .map(([id, motif]) => `${id} (${MOTIF_MESSAGES[motif] || "not eligible"})`);
  const more =
    problems.length > shown.length
      ? `, +${problems.length - shown.length} more`
      : "";
  return `${shown.join(", ")}${more}`;
};

// Gate used before saving any grade. Every student must exist, be active, have an APPROVED
// academic profile and match all four fields of the evaluation.
// Returns null if all are eligible, otherwise a failure response.
const ensureStudentsEligible = async (jeton, evaluation, etudiantIds) => {
  if (!hasGroup(evaluation))
    return {
      success: false,
      message:
        "This evaluation has no academic group (niveau, filiere, specialite, groupe). Update it with modifierEvaluation before entering notes.",
    };
  const ids = [...new Set(etudiantIds.map(Number))];
  const { results, failure } = await checkStudents(jeton, evaluation, ids);
  if (failure) return failure;
  const problems = ids
    .filter((id) => !results.get(id).eligible)
    .map((id) => [id, results.get(id).motif]);
  if (problems.length === 0) return null;
  return {
    success: false,
    message: `Cannot save: ${problems.length > 1 ? "students" : "student"} not eligible for this evaluation: ${describeProblems(problems)}.`,
  };
};

// Used when the academic group of an evaluation that already has notes is changed: existing
// notes must belong to students that exist and match the new group. Status checks
// (inactive / not approved) are deliberately not applied to notes that already exist.
const ensureExistingNotesInGroup = async (jeton, group, etudiantIds) => {
  const ids = [...new Set(etudiantIds.map(Number))];
  const { results, failure } = await checkStudents(jeton, group, ids);
  if (failure) return failure;
  const problems = ids
    .filter((id) =>
      ["INTROUVABLE", "NON_CORRESPONDANT"].includes(results.get(id).motif),
    )
    .map((id) => [id, results.get(id).motif]);
  if (problems.length === 0) return null;
  return {
    success: false,
    message: `Cannot change the academic group: existing notes belong to students outside the new group: ${describeProblems(problems)}.`,
  };
};

module.exports = {
  ensureValidGroup,
  checkStudents,
  ensureStudentsEligible,
  ensureExistingNotesInGroup,
};
