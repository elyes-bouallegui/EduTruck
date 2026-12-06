const { Evaluation, Note } = require("../models");
const { Op } = require("sequelize");
const { requireEnseignantOrAdmin } = require("../middleware/auth");
const { ensureTeacherAssigned } = require("../services/matiereClient");
const {
  ensureValidGroup,
  ensureExistingNotesInGroup,
} = require("../services/etudiantsClient");
const {
  GROUP_FIELDS,
  readGroup,
  missingGroupFields,
  groupFilter,
  formatGroup,
  sameGroup,
} = require("../utils/academicGroup");

const VALID_TYPES = ["DS", "EXAMEN", "TP", "ORAL"];
const MAX_BAREME = 100;
const MAX_COEFFICIENT = 10;

const formatEvaluation = (e) => ({
  id: e.id,
  matiereId: e.matiereId,
  enseignantId: e.enseignantId,
  ...formatGroup(e),
  titre: e.titre,
  typeEvaluation: e.typeEvaluation,
  bareme: String(e.bareme),
  coefficient: String(e.coefficient),
  dateEvaluation: e.dateEvaluation,
  semestre: e.semestre,
  anneeUniversitaire: e.anneeUniversitaire,
});

const parseEvaluationFields = (args) => {
  const matiereId = Number(args?.matiereId);
  const titre = String(args?.titre ?? "").trim();
  const typeEvaluation = String(args?.typeEvaluation ?? "")
    .trim()
    .toUpperCase();
  const bareme = Number(args?.bareme);
  const coefficient = Number(args?.coefficient);
  const group = readGroup(args);
  const dateEvaluation = String(args?.dateEvaluation ?? "").trim();
  const semestre = Number(args?.semestre);
  const anneeUniversitaire = String(args?.anneeUniversitaire ?? "").trim();

  if (!Number.isInteger(matiereId) || matiereId <= 0)
    return { error: "A valid matiereId is required." };
  if (!titre) return { error: "Title (titre) is required." };
  if (!VALID_TYPES.includes(typeEvaluation))
    return {
      error: `typeEvaluation must be one of: ${VALID_TYPES.join(", ")}.`,
    };
  if (!Number.isFinite(bareme) || bareme <= 0 || bareme > MAX_BAREME)
    return {
      error: `bareme must be a positive number not greater than ${MAX_BAREME}.`,
    };
  if (
    !Number.isFinite(coefficient) ||
    coefficient <= 0 ||
    coefficient > MAX_COEFFICIENT
  )
    return {
      error: `coefficient must be a positive number not greater than ${MAX_COEFFICIENT}.`,
    };
  const missingGroup = missingGroupFields(group);
  if (missingGroup.length > 0)
    return {
      error: `${missingGroup.join(", ")} ${missingGroup.length > 1 ? "are" : "is"} required (niveau, filiere, specialite and groupe together identify the target group).`,
    };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateEvaluation))
    return { error: "dateEvaluation must be in YYYY-MM-DD format." };
  if (!Number.isInteger(semestre) || semestre < 1 || semestre > 2)
    return { error: "semestre must be 1 or 2." };
  if (!/^\d{4}-\d{4}$/.test(anneeUniversitaire))
    return {
      error: "anneeUniversitaire must be in YYYY-YYYY format (e.g. 2025-2026).",
    };

  return {
    matiereId,
    titre,
    typeEvaluation,
    bareme,
    coefficient,
    ...group,
    dateEvaluation,
    semestre,
    anneeUniversitaire,
  };
};

const creerEvaluation = async (args) => {
  try {
    const caller = await requireEnseignantOrAdmin(args?.jeton);
    if (caller.success === false) return caller;
    const fields = parseEvaluationFields(args);
    if (fields.error) return { success: false, message: fields.error };
    // A teacher can only create evaluations for subjects assigned to them (checked in matiere-service).
    const notAssigned = await ensureTeacherAssigned(
      args?.jeton,
      caller,
      fields.matiereId,
    );
    if (notAssigned) return notAssigned;
    // The niveau/filiere/specialite/groupe combination is validated by etudiants-service,
    // which owns the academic configuration.
    const invalidGroup = await ensureValidGroup(args?.jeton, readGroup(fields));
    if (invalidGroup) return invalidGroup;
    const enseignantId =
      caller.role === "admin" && args?.enseignantId
        ? Number(args.enseignantId)
        : caller.idUtilisateur;
    if (!Number.isInteger(enseignantId) || enseignantId <= 0)
      return { success: false, message: "A valid enseignantId is required." };
    const existing = await Evaluation.findOne({
      where: {
        matiereId: fields.matiereId,
        titre: fields.titre,
        ...readGroup(fields),
        typeEvaluation: fields.typeEvaluation,
        dateEvaluation: fields.dateEvaluation,
      },
    });
    if (existing)
      return {
        success: false,
        message:
          "An evaluation with the same title, type and date already exists for this subject and class.",
      };
    const evaluation = await Evaluation.create({
      matiereId: fields.matiereId,
      enseignantId,
      ...readGroup(fields),
      titre: fields.titre,
      typeEvaluation: fields.typeEvaluation,
      bareme: fields.bareme,
      coefficient: fields.coefficient,
      dateEvaluation: fields.dateEvaluation,
      semestre: fields.semestre,
      anneeUniversitaire: fields.anneeUniversitaire,
    });
    return {
      success: true,
      message: "Evaluation created successfully.",
      evaluation: formatEvaluation(evaluation),
    };
  } catch (error) {
    console.error("Create Evaluation Error:", error);
    return {
      success: false,
      message: "An error occurred while creating the evaluation.",
    };
  }
};

const listerEvaluations = async (args) => {
  try {
    const caller = await requireEnseignantOrAdmin(args?.jeton);
    if (caller.success === false) return caller;
    const where = {};
    if (caller.role === "enseignant") where.enseignantId = caller.idUtilisateur;
    if (args?.matiereId) {
      const mid = Number(args.matiereId);
      if (Number.isInteger(mid) && mid > 0) where.matiereId = mid;
    }
    Object.assign(where, groupFilter(args));
    if (args?.typeEvaluation) {
      const t = String(args.typeEvaluation).trim().toUpperCase();
      if (VALID_TYPES.includes(t)) where.typeEvaluation = t;
    }
    if (args?.semestre) {
      const s = Number(args.semestre);
      if (s === 1 || s === 2) where.semestre = s;
    }
    if (args?.anneeUniversitaire)
      where.anneeUniversitaire = String(args.anneeUniversitaire).trim();
    const page = Math.max(1, Number(args?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(args?.limit) || 20));
    const offset = (page - 1) * limit;
    const result = await Evaluation.findAndCountAll({
      where,
      attributes: [
        "id",
        "matiereId",
        "enseignantId",
        ...GROUP_FIELDS,
        "titre",
        "typeEvaluation",
        "bareme",
        "coefficient",
        "dateEvaluation",
        "semestre",
        "anneeUniversitaire",
      ],
      order: [
        ["dateEvaluation", "DESC"],
        ["id", "DESC"],
      ],
      limit,
      offset,
    });
    const totalPages = Math.ceil(result.count / limit) || 0;
    return {
      success: true,
      message: "Evaluations retrieved successfully.",
      currentPage: page,
      totalPages,
      totalItems: result.count,
      evaluations: result.rows.map(formatEvaluation),
    };
  } catch (error) {
    console.error("List Evaluations Error:", error);
    return {
      success: false,
      message: "An error occurred while retrieving evaluations.",
      currentPage: 1,
      totalPages: 0,
      totalItems: 0,
      evaluations: [],
    };
  }
};

const obtenirEvaluationParId = async (args) => {
  try {
    const caller = await requireEnseignantOrAdmin(args?.jeton);
    if (caller.success === false) return caller;
    const id = Number(args?.id);
    if (!Number.isInteger(id) || id <= 0)
      return { success: false, message: "A valid evaluation ID is required." };
    const evaluation = await Evaluation.findByPk(id);
    if (!evaluation)
      return { success: false, message: "Evaluation not found." };
    if (
      caller.role === "enseignant" &&
      evaluation.enseignantId !== caller.idUtilisateur
    )
      return {
        success: false,
        message: "Unauthorized: you can only view your own evaluations.",
      };
    return {
      success: true,
      message: "Evaluation retrieved successfully.",
      evaluation: formatEvaluation(evaluation),
    };
  } catch (error) {
    console.error("Get Evaluation By Id Error:", error);
    return {
      success: false,
      message: "An error occurred while retrieving the evaluation.",
    };
  }
};

const modifierEvaluation = async (args) => {
  try {
    const caller = await requireEnseignantOrAdmin(args?.jeton);
    if (caller.success === false) return caller;
    const id = Number(args?.id);
    if (!Number.isInteger(id) || id <= 0)
      return { success: false, message: "A valid evaluation ID is required." };
    const evaluation = await Evaluation.findByPk(id);
    if (!evaluation)
      return { success: false, message: "Evaluation not found." };
    if (
      caller.role === "enseignant" &&
      evaluation.enseignantId !== caller.idUtilisateur
    )
      return {
        success: false,
        message: "Unauthorized: you can only modify your own evaluations.",
      };
    const fields = parseEvaluationFields(args);
    if (fields.error) return { success: false, message: fields.error };
    // The teacher must be assigned to the current subject AND to the target subject.
    const notAssignedCurrent = await ensureTeacherAssigned(
      args?.jeton,
      caller,
      evaluation.matiereId,
    );
    if (notAssignedCurrent) return notAssignedCurrent;
    if (fields.matiereId !== evaluation.matiereId) {
      const notAssignedTarget = await ensureTeacherAssigned(
        args?.jeton,
        caller,
        fields.matiereId,
      );
      if (notAssignedTarget) return notAssignedTarget;
    }
    const existing = await Evaluation.findOne({
      where: {
        matiereId: fields.matiereId,
        titre: fields.titre,
        ...readGroup(fields),
        typeEvaluation: fields.typeEvaluation,
        dateEvaluation: fields.dateEvaluation,
        id: { [Op.ne]: id },
      },
    });
    if (existing)
      return {
        success: false,
        message:
          "Another evaluation with the same title, type and date already exists.",
      };
    const enseignantId =
      caller.role === "admin" && args?.enseignantId
        ? Number(args.enseignantId)
        : evaluation.enseignantId;
    if (!Number.isInteger(enseignantId) || enseignantId <= 0)
      return { success: false, message: "A valid enseignantId is required." };
    const highestNote = Number(
      await Note.max("valeur", { where: { evaluationId: id } }),
    );
    if (highestNote > fields.bareme)
      return {
        success: false,
        message: `bareme cannot be lower than an existing note (${highestNote}).`,
      };
    // Academic group: only re-validated (and checked against existing notes) when it changes.
    // This is also how a legacy evaluation (no group yet) receives its four fields.
    const newGroup = readGroup(fields);
    if (!sameGroup(newGroup, evaluation)) {
      const invalidGroup = await ensureValidGroup(args?.jeton, newGroup);
      if (invalidGroup) return invalidGroup;
      const existingNotes = await Note.findAll({
        where: { evaluationId: id },
        attributes: ["etudiantId"],
      });
      if (existingNotes.length > 0) {
        const outsideGroup = await ensureExistingNotesInGroup(
          args?.jeton,
          newGroup,
          existingNotes.map((n) => n.etudiantId),
        );
        if (outsideGroup) return outsideGroup;
      }
    }
    await evaluation.update({
      matiereId: fields.matiereId,
      enseignantId,
      ...newGroup,
      titre: fields.titre,
      typeEvaluation: fields.typeEvaluation,
      bareme: fields.bareme,
      coefficient: fields.coefficient,
      dateEvaluation: fields.dateEvaluation,
      semestre: fields.semestre,
      anneeUniversitaire: fields.anneeUniversitaire,
    });
    return {
      success: true,
      message: "Evaluation updated successfully.",
      evaluation: formatEvaluation(evaluation),
    };
  } catch (error) {
    console.error("Update Evaluation Error:", error);
    return {
      success: false,
      message: "An error occurred while updating the evaluation.",
    };
  }
};

const supprimerEvaluation = async (args) => {
  let transaction = null;
  try {
    const caller = await requireEnseignantOrAdmin(args?.jeton);
    if (caller.success === false) return caller;
    const id = Number(args?.id);
    if (!Number.isInteger(id) || id <= 0)
      return { success: false, message: "A valid evaluation ID is required." };
    const evaluation = await Evaluation.findByPk(id);
    if (!evaluation)
      return { success: false, message: "Evaluation not found." };
    if (
      caller.role === "enseignant" &&
      evaluation.enseignantId !== caller.idUtilisateur
    )
      return {
        success: false,
        message: "Unauthorized: you can only delete your own evaluations.",
      };
    const notAssigned = await ensureTeacherAssigned(
      args?.jeton,
      caller,
      evaluation.matiereId,
    );
    if (notAssigned) return notAssigned;
    transaction = await Evaluation.sequelize.transaction();
    const deletedNotes = await Note.destroy({
      where: { evaluationId: id },
      transaction,
    });
    await evaluation.destroy({ transaction });
    await transaction.commit();
    transaction = null;
    return {
      success: true,
      message: "Evaluation and related notes deleted successfully.",
      deletedNotes,
    };
  } catch (error) {
    if (transaction) {
      try {
        await transaction.rollback();
      } catch (rollbackError) {
        console.error("Delete Evaluation Rollback Error:", rollbackError);
      }
    }
    console.error("Delete Evaluation Error:", error);
    return {
      success: false,
      message: "An error occurred while deleting the evaluation.",
    };
  }
};

module.exports = {
  creerEvaluation,
  listerEvaluations,
  obtenirEvaluationParId,
  modifierEvaluation,
  supprimerEvaluation,
};
