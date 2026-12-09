const { Evaluation, Note, DecisionHistorique } = require("../models");
const { Op } = require("sequelize");
const {
  requireEnseignant,
  requireAdmin,
  requireEnseignantOrAdmin,
  requireAnyUser,
} = require("../middleware/auth");
const {
  GROUP_FIELDS,
  readGroup,
  missingGroupFields,
  groupFilter,
  formatGroup,
  EMPTY_GROUP,
} = require("../utils/academicGroup");

// Statuts valides pour le workflow de validation.
const STATUT = {
  BROUILLON: "brouillon",
  SOUMIS: "soumis",
  VALIDE: "valide",
  REFUSE: "refuse",
};

const GROUP_REQUIRED_MESSAGE =
  "niveau, filiere, specialite and groupe are all required.";

const formatDate = (d) => (d ? new Date(d).toISOString() : "");

const formatEvaluationSoumission = (e) => ({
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
  statutValidation: e.statutValidation,
  motifRefus: e.motifRefus || "",
  traitePar: e.traitePar || 0,
  traiteLe: formatDate(e.traiteLe),
  soumisLe: formatDate(e.soumisLe),
  commentaireSoumission: e.commentaireSoumission || "",
});

const formatNoteSoumission = (n) => ({
  etudiantId: n.etudiantId,
  valeur: n.valeur !== null && n.valeur !== undefined ? String(n.valeur) : "",
  commentaire: n.commentaire || "",
});

const logDecision = async (
  evaluationId,
  action,
  acteurId,
  acteurRole,
  motif = null,
  commentaire = null,
  transaction = null,
) =>
  DecisionHistorique.create(
    {
      evaluationId,
      action,
      acteurId,
      acteurRole,
      motif,
      commentaire,
    },
    { transaction },
  );

// Vérifie qu'une évaluation appartient bien à l'enseignant connecté.
// Retourne { evaluation, caller } ou { success: false, message }.
const getOwnedEvaluation = async (jeton, evaluationId) => {
  const caller = await requireEnseignant(jeton);
  if (caller.success === false) return caller;
  const id = Number(evaluationId);
  if (!Number.isInteger(id) || id <= 0)
    return { success: false, message: "A valid evaluation ID is required." };
  const evaluation = await Evaluation.findByPk(id);
  if (!evaluation) return { success: false, message: "Evaluation not found." };
  if (evaluation.enseignantId !== caller.idUtilisateur)
    return {
      success: false,
      message: "Unauthorized: you can only manage your own evaluations.",
    };
  return { evaluation, caller };
};

// Vérifie que le caller est admin et renvoie l'évaluation (toutes évaluations accessibles à l'admin).
const getAdminEvaluation = async (jeton, evaluationId) => {
  const denied = await requireAdmin(jeton);
  if (denied) return denied;
  const id = Number(evaluationId);
  if (!Number.isInteger(id) || id <= 0)
    return { success: false, message: "A valid evaluation ID is required." };
  const evaluation = await Evaluation.findByPk(id);
  if (!evaluation) return { success: false, message: "Evaluation not found." };
  return { evaluation };
};

// ─── soumettreEvaluations ──────────────────────────────────────────
// L'enseignant envoie une ou plusieurs de SES évaluations à l'administration.
// Transitions autorisées : brouillon → soumis, refuse → soumis.
// Une évaluation déjà soumise ou validée n'est pas renvoyée (silencieusement ignorée).
const soumettreEvaluations = async (args) => {
  let transaction = null;
  try {
    const caller = await requireEnseignant(args?.jeton);
    if (caller.success === false) return caller;
    const enseignantId = caller.idUtilisateur;

    let ids = args?.evaluationIds;
    if (!Array.isArray(ids)) ids = ids ? [ids] : [];
    ids = [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
    if (ids.length === 0)
      return { success: false, message: "At least one evaluationId is required." };
    if (ids.length > 50)
      return { success: false, message: "Cannot submit more than 50 evaluations at once." };

    const commentaire = args?.commentaire ? String(args.commentaire).trim().slice(0, 1000) : null;

    const evaluations = await Evaluation.findAll({
      where: { id: { [Op.in]: ids }, enseignantId },
    });
    if (evaluations.length !== ids.length)
      return {
        success: false,
        message: "Some evaluations were not found or do not belong to you.",
      };

    // On ne soumet que les évaluations en brouillon ou refusées.
    const toSubmit = evaluations.filter(
      (e) =>
        e.statutValidation === STATUT.BROUILLON ||
        e.statutValidation === STATUT.REFUSE,
    );

    if (toSubmit.length === 0) {
      return {
        success: true,
        message:
          "No evaluation to submit (already submitted or already validated).",
        submitted: 0,
        evaluationIds: [],
      };
    }

    transaction = await Evaluation.sequelize.transaction();
    const now = new Date();
    for (const e of toSubmit) {
      await e.update(
        {
          statutValidation: STATUT.SOUMIS,
          soumisLe: now,
          motifRefus: null,
          traitePar: null,
          traiteLe: null,
          commentaireSoumission: commentaire,
        },
        { transaction },
      );
      await logDecision(
        e.id,
        "soumis",
        enseignantId,
        "enseignant",
        null,
        commentaire,
        transaction,
      );
    }
    await transaction.commit();
    transaction = null;

    return {
      success: true,
      message: `${toSubmit.length} evaluation(s) submitted to the administrator.`,
      submitted: toSubmit.length,
      evaluationIds: toSubmit.map((e) => e.id),
    };
  } catch (error) {
    if (transaction) {
      try { await transaction.rollback(); } catch (e) { /* ignore */ }
    }
    console.error("Soumettre Evaluations Error:", error);
    return { success: false, message: "An error occurred while submitting the evaluations.", submitted: 0, evaluationIds: [] };
  }
};

// ─── listerSoumissions ─────────────────────────────────────────────
// Admin : toutes les évaluations ; Enseignant : uniquement les siennes.
// Filtres : statut, matiereId, groupe académique, enseignantId.
// Renvoie les évaluations avec leurs notes (pour l'aperçu rapide côté admin).
const listerSoumissions = async (args) => {
  try {
    const caller = await requireEnseignantOrAdmin(args?.jeton);
    if (caller.success === false) return caller;

    const where = {};
    if (caller.role === "enseignant") where.enseignantId = caller.idUtilisateur;
    if (args?.enseignantId) {
      const eid = Number(args.enseignantId);
      if (Number.isInteger(eid) && eid > 0) where.enseignantId = eid;
    }
    if (args?.matiereId) {
      const mid = Number(args.matiereId);
      if (Number.isInteger(mid) && mid > 0) where.matiereId = mid;
    }
    Object.assign(where, groupFilter(args));
    if (args?.statut) {
      const s = String(args.statut).trim().toLowerCase();
      if ([STATUT.BROUILLON, STATUT.SOUMIS, STATUT.VALIDE, STATUT.REFUSE].includes(s))
        where.statutValidation = s;
    }
    if (args?.semestre) {
      const s = Number(args.semestre);
      if (s === 1 || s === 2) where.semestre = s;
    }
    if (args?.anneeUniversitaire)
      where.anneeUniversitaire = String(args.anneeUniversitaire).trim();

    const page = Math.max(1, Number(args?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(args?.limit) || 50));
    const offset = (page - 1) * limit;

    // Admin : par défaut, on ne renvoie que les évaluations soumises/validées/refusées
    // (pas les brouillons, qui sont privées à l'enseignant). Sauf si statut explicite.
    if (
      caller.role === "admin" &&
      !where.statutValidation &&
      !args?.includeBrouillon
    ) {
      where.statutValidation = { [Op.in]: [STATUT.SOUMIS, STATUT.VALIDE, STATUT.REFUSE] };
    }

    const result = await Evaluation.findAndCountAll({
      where,
      attributes: [
        "id", "matiereId", "enseignantId", ...GROUP_FIELDS,
        "titre", "typeEvaluation", "bareme", "coefficient",
        "dateEvaluation", "semestre", "anneeUniversitaire",
        "statutValidation", "motifRefus", "traitePar", "traiteLe", "soumisLe",
        "commentaireSoumission", "createdAt", "updatedAt",
      ],
      order: [["soumisLe", "DESC"], ["id", "DESC"]],
      limit,
      offset,
    });

    // Notes associées (une seule requête groupée).
    const evalIds = result.rows.map((e) => e.id);
    const notes = evalIds.length
      ? await Note.findAll({
          where: { evaluationId: { [Op.in]: evalIds } },
          attributes: ["evaluationId", "etudiantId", "valeur", "commentaire"],
          order: [["etudiantId", "ASC"]],
        })
      : [];

    const notesByEval = new Map();
    for (const n of notes) {
      if (!notesByEval.has(n.evaluationId)) notesByEval.set(n.evaluationId, []);
      notesByEval.get(n.evaluationId).push(formatNoteSoumission(n));
    }

    const totalPages = Math.ceil(result.count / limit) || 0;
    return {
      success: true,
      message: "Submissions retrieved successfully.",
      currentPage: page,
      totalPages,
      totalItems: result.count,
      evaluations: result.rows.map((e) => ({
        ...formatEvaluationSoumission(e),
        notes: notesByEval.get(e.id) || [],
        totalNotes: (notesByEval.get(e.id) || []).length,
        gradedNotes: (notesByEval.get(e.id) || []).filter((n) => n.valeur !== "").length,
      })),
    };
  } catch (error) {
    console.error("Lister Soumissions Error:", error);
    return {
      success: false,
      message: "An error occurred while retrieving the submissions.",
      currentPage: 1, totalPages: 0, totalItems: 0, evaluations: [],
    };
  }
};

// ─── validerSoumission ─────────────────────────────────────────────
// Admin valide une évaluation (soumis → valide). Les notes deviennent officielles.
const validerSoumission = async (args) => {
  let transaction = null;
  try {
    const acc = await getAdminEvaluation(args?.jeton, args?.evaluationId);
    if (acc.success === false) return acc;
    const { evaluation } = acc;

    if (evaluation.statutValidation !== STATUT.SOUMIS)
      return {
        success: false,
        message: `Cannot validate: current status is '${evaluation.statutValidation}'. Only submitted evaluations can be validated.`,
      };

    const commentaire = args?.commentaire ? String(args.commentaire).trim().slice(0, 1000) : null;

    transaction = await Evaluation.sequelize.transaction();
    const now = new Date();
    await evaluation.update(
      {
        statutValidation: STATUT.VALIDE,
        traiteLe: now,
        motifRefus: null,
        commentaireSoumission: commentaire ?? evaluation.commentaireSoumission,
      },
      { transaction },
    );
    // traitePar est l'id de l'admin connecté : on le récupère via requireAdmin + identifierUtilisateur
    // (requireAdmin ne renvoie pas l'id ; on le retrouve via le jeton)
    const authClient = require("../services/authClient");
    let adminId = 0;
    try {
      const idResp = await authClient.identifierUtilisateur(args?.jeton);
      if (idResp && idResp.succes && idResp.code === "OK") adminId = Number(idResp.idUtilisateur);
    } catch (e) { /* keep 0 */ }
    if (adminId) {
      await evaluation.update({ traitePar: adminId }, { transaction });
    }
    await logDecision(evaluation.id, "valide", adminId, "admin", null, commentaire, transaction);
    await transaction.commit();
    transaction = null;

    return {
      success: true,
      message: "Evaluation validated. Notes are now official.",
      evaluation: formatEvaluationSoumission(evaluation),
    };
  } catch (error) {
    if (transaction) { try { await transaction.rollback(); } catch (e) {} }
    console.error("Valider Soumission Error:", error);
    return { success: false, message: "An error occurred while validating the submission." };
  }
};

// ─── refuserSoumission ─────────────────────────────────────────────
// Admin refuse une évaluation (soumis → refuse) avec un motif obligatoire.
const refuserSoumission = async (args) => {
  let transaction = null;
  try {
    const acc = await getAdminEvaluation(args?.jeton, args?.evaluationId);
    if (acc.success === false) return acc;
    const { evaluation } = acc;

    if (evaluation.statutValidation !== STATUT.SOUMIS)
      return {
        success: false,
        message: `Cannot refuse: current status is '${evaluation.statutValidation}'. Only submitted evaluations can be refused.`,
      };

    const motif = String(args?.motif ?? "").trim();
    if (motif.length < 5)
      return { success: false, message: "A refusal motif of at least 5 characters is required." };
    const commentaire = args?.commentaire ? String(args.commentaire).trim().slice(0, 1000) : null;

    transaction = await Evaluation.sequelize.transaction();
    const now = new Date();
    const authClient = require("../services/authClient");
    let adminId = 0;
    try {
      const idResp = await authClient.identifierUtilisateur(args?.jeton);
      if (idResp && idResp.succes && idResp.code === "OK") adminId = Number(idResp.idUtilisateur);
    } catch (e) { /* keep 0 */ }

    await evaluation.update(
      {
        statutValidation: STATUT.REFUSE,
        motifRefus: motif,
        traiteLe: now,
        traitePar: adminId || null,
        commentaireSoumission: commentaire ?? evaluation.commentaireSoumission,
      },
      { transaction },
    );
    await logDecision(evaluation.id, "refuse", adminId, "admin", motif, commentaire, transaction);
    await transaction.commit();
    transaction = null;

    return {
      success: true,
      message: "Evaluation refused. The teacher has been informed and can correct and resubmit.",
      evaluation: formatEvaluationSoumission(evaluation),
    };
  } catch (error) {
    if (transaction) { try { await transaction.rollback(); } catch (e) {} }
    console.error("Refuser Soumission Error:", error);
    return { success: false, message: "An error occurred while refusing the submission." };
  }
};

// ─── obtenirStatutSoumission ──────────────────────────────────────
// L'enseignant consulte le statut de validation de SES évaluations.
const obtenirStatutSoumission = async (args) => {
  try {
    const owned = await getOwnedEvaluation(args?.jeton, args?.evaluationId);
    if (owned.success === false) return owned;
    const { evaluation } = owned;
    return {
      success: true,
      message: "Submission status retrieved successfully.",
      evaluation: formatEvaluationSoumission(evaluation),
    };
  } catch (error) {
    console.error("Obtenir Statut Soumission Error:", error);
    return { success: false, message: "An error occurred while retrieving the submission status." };
  }
};

// ─── obtenirHistoriqueDecisions ───────────────────────────────────
// Renvoie l'historique auditable des décisions d'une évaluation.
// Enseignant : sa propre évaluation uniquement ; admin : toutes.
const obtenirHistoriqueDecisions = async (args) => {
  try {
    const caller = await requireEnseignantOrAdmin(args?.jeton);
    if (caller.success === false) return caller;
    const id = Number(args?.evaluationId);
    if (!Number.isInteger(id) || id <= 0)
      return { success: false, message: "A valid evaluation ID is required." };
    const evaluation = await Evaluation.findByPk(id);
    if (!evaluation) return { success: false, message: "Evaluation not found." };
    if (caller.role === "enseignant" && evaluation.enseignantId !== caller.idUtilisateur)
      return { success: false, message: "Unauthorized: you can only view history of your own evaluations." };

    const rows = await DecisionHistorique.findAll({
      where: { evaluationId: id },
      order: [["dateAction", "DESC"], ["id", "DESC"]],
      limit: 100,
    });

    return {
      success: true,
      message: "Decision history retrieved successfully.",
      evaluationId: id,
      total: rows.length,
      historique: rows.map((r) => ({
        id: r.id,
        action: r.action,
        acteurId: r.acteurId,
        acteurRole: r.acteurRole,
        motif: r.motif || "",
        commentaire: r.commentaire || "",
        dateAction: formatDate(r.dateAction),
      })),
    };
  } catch (error) {
    console.error("Obtenir Historique Decisions Error:", error);
    return { success: false, message: "An error occurred while retrieving the decision history.", evaluationId: 0, total: 0, historique: [] };
  }
};

module.exports = {
  soumettreEvaluations,
  listerSoumissions,
  validerSoumission,
  refuserSoumission,
  obtenirStatutSoumission,
  obtenirHistoriqueDecisions,
};
