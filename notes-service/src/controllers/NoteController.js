const { Evaluation, Note } = require("../models");
const { Op } = require("sequelize");
const {
  requireEnseignant,
  requireEnseignantOrAdmin,
  requireAnyUser,
  authErrorMessage,
} = require("../middleware/auth");

// ─── Helpers ─────────────────────────────────────────────────────────

const formatNote = (n) => ({
  id: n.id,
  evaluationId: n.evaluationId,
  etudiantId: n.etudiantId,
  valeur: n.valeur !== null && n.valeur !== undefined ? String(n.valeur) : "",
  commentaire: n.commentaire || "",
});

// Validate a note value against the evaluation's bareme.
// A null/empty value is allowed (student was absent or not yet graded).
const validateNoteValue = (valeur, bareme) => {
  if (valeur === null || valeur === undefined || String(valeur).trim() === "") {
    return { ok: true, valeur: null };
  }

  const v = Number(valeur);

  if (!Number.isFinite(v) || v < 0) {
    return { ok: false, message: "Note value must be a non-negative number." };
  }

  if (v > bareme) {
    return {
      ok: false,
      message: `Note value cannot exceed the bareme (${bareme}).`,
    };
  }

  return { ok: true, valeur: v };
};

// Only the fields actually sent are changed:
//   absent field -> keep the stored value
//   empty field  -> clear the stored value
const buildNoteUpdates = (source, bareme) => {
  const updates = {};

  if (source?.valeur !== undefined) {
    const check = validateNoteValue(source.valeur, bareme);
    if (!check.ok) return check;
    updates.valeur = check.valeur;
  }

  if (source?.commentaire !== undefined) {
    updates.commentaire = String(source.commentaire ?? "").trim() || null;
  }

  return { ok: true, updates };
};

// For write operations: the caller MUST be the teacher who owns the evaluation.
// Returns { evaluation, caller } or a failure payload.
const getOwnedEvaluation = async (jeton, evaluationId) => {
  const caller = requireEnseignant(jeton);
  if (caller.success === false) return caller;

  const id = Number(evaluationId);

  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, message: "A valid evaluation ID is required." };
  }

  const evaluation = await Evaluation.findByPk(id);

  if (!evaluation) {
    return { success: false, message: "Evaluation not found." };
  }

  if (evaluation.enseignantId !== caller.idUtilisateur) {
    return {
      success: false,
      message:
        "Unauthorized: you can only manage notes for your own evaluations.",
    };
  }

  return { evaluation, caller };
};

// For read operations: the owner teacher OR an admin.
// Returns { evaluation, caller } or a failure payload.
const getAccessibleEvaluation = async (jeton, evaluationId) => {
  const caller = await requireEnseignantOrAdmin(jeton);
  if (caller.success === false) return caller;

  const id = Number(evaluationId);

  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, message: "A valid evaluation ID is required." };
  }

  const evaluation = await Evaluation.findByPk(id);

  if (!evaluation) {
    return { success: false, message: "Evaluation not found." };
  }

  if (
    caller.role === "enseignant" &&
    evaluation.enseignantId !== caller.idUtilisateur
  ) {
    return {
      success: false,
      message:
        "Unauthorized: you can only view notes for your own evaluations.",
    };
  }

  return { evaluation, caller };
};

// ─── 1. saisirNote ───────────────────────────────────────────────────
// Create or update a single note (upsert on evaluationId + etudiantId).

const saisirNote = async (args) => {
  try {
    const owned = await getOwnedEvaluation(args?.jeton, args?.evaluationId);
    if (owned.success === false) return owned;

    const { evaluation } = owned;

    const etudiantId = Number(args?.etudiantId);

    if (!Number.isInteger(etudiantId) || etudiantId <= 0) {
      return { success: false, message: "A valid etudiantId is required." };
    }

    const check = buildNoteUpdates(args, Number(evaluation.bareme));
    if (!check.ok) return { success: false, message: check.message };

    const [note, created] = await Note.findOrCreate({
      where: { evaluationId: evaluation.id, etudiantId },
      defaults: check.updates,
    });

    if (!created) {
      await note.update(check.updates);
    }

    return {
      success: true,
      message: created
        ? "Note created successfully."
        : "Note updated successfully.",
      note: formatNote(note),
    };
  } catch (error) {
    console.error("Saisir Note Error:", error);

    return {
      success: false,
      message: "An error occurred while saving the note.",
    };
  }
};

// ─── 2. saisirNotesEnMasse ───────────────────────────────────────────
// Save many notes for one evaluation in a single transactional call.
// SOAP often delivers a single-element array as a bare object, so we
// normalize that to [object] before processing.

const saisirNotesEnMasse = async (args) => {
  let transaction = null;

  try {
    const owned = await getOwnedEvaluation(args?.jeton, args?.evaluationId);
    if (owned.success === false) return owned;

    const { evaluation } = owned;

    let rawNotes = args?.notes;

    if (!Array.isArray(rawNotes)) {
      rawNotes = rawNotes ? [rawNotes] : [];
    }

    if (rawNotes.length === 0) {
      return { success: false, message: "At least one note is required." };
    }

    if (rawNotes.length > 500) {
      return {
        success: false,
        message: "Cannot save more than 500 notes at once.",
      };
    }

    // Validate every note BEFORE touching the database
    const validated = [];
    const seenStudents = new Set();
    const bareme = Number(evaluation.bareme);

    for (const item of rawNotes) {
      const etudiantId = Number(item?.etudiantId);

      if (!Number.isInteger(etudiantId) || etudiantId <= 0) {
        return {
          success: false,
          message: `Invalid etudiantId in notes array.`,
        };
      }

      if (seenStudents.has(etudiantId)) {
        return {
          success: false,
          message: `Duplicate etudiantId: ${etudiantId}.`,
        };
      }
      seenStudents.add(etudiantId);

      const check = buildNoteUpdates(item, bareme);
      if (!check.ok) return { success: false, message: check.message };

      validated.push({
        evaluationId: evaluation.id,
        etudiantId,
        updates: check.updates,
      });
    }

    // Upsert each note inside a single transaction
    transaction = await Note.sequelize.transaction();

    const results = [];

    for (const v of validated) {
      const [note, created] = await Note.findOrCreate({
        where: {
          evaluationId: v.evaluationId,
          etudiantId: v.etudiantId,
        },
        defaults: v.updates,
        transaction,
      });

      if (!created) {
        await note.update(v.updates, { transaction });
      }

      results.push({ etudiantId: v.etudiantId, noteId: note.id, created });
    }

    await transaction.commit();
    transaction = null;

    return {
      success: true,
      message: `${results.length} note(s) saved successfully.`,
      saved: results.length,
      created: results.filter((r) => r.created).length,
      updated: results.filter((r) => !r.created).length,
      notes: results.map((r) => ({
        etudiantId: r.etudiantId,
        noteId: r.noteId,
      })),
    };
  } catch (error) {
    if (transaction) {
      try {
        await transaction.rollback();
      } catch (rollbackError) {
        console.error("Saisir Notes En Masse Rollback Error:", rollbackError);
      }
    }

    console.error("Saisir Notes En Masse Error:", error);

    return {
      success: false,
      message: "An error occurred while saving the notes.",
    };
  }
};

// ─── 3. modifierNote ─────────────────────────────────────────────────
// Update an existing note only (does NOT create a new one).

const modifierNote = async (args) => {
  try {
    const owned = await getOwnedEvaluation(args?.jeton, args?.evaluationId);
    if (owned.success === false) return owned;

    const { evaluation } = owned;

    const etudiantId = Number(args?.etudiantId);

    if (!Number.isInteger(etudiantId) || etudiantId <= 0) {
      return { success: false, message: "A valid etudiantId is required." };
    }

    const check = buildNoteUpdates(args, Number(evaluation.bareme));
    if (!check.ok) return { success: false, message: check.message };

    const note = await Note.findOne({
      where: { evaluationId: evaluation.id, etudiantId },
    });

    if (!note) {
      return {
        success: false,
        message: "Note not found for this student and evaluation.",
      };
    }

    await note.update(check.updates);

    return {
      success: true,
      message: "Note updated successfully.",
      note: formatNote(note),
    };
  } catch (error) {
    console.error("Modifier Note Error:", error);

    return {
      success: false,
      message: "An error occurred while updating the note.",
    };
  }
};

// ─── 4. obtenirNotesParEvaluation ────────────────────────────────────

const obtenirNotesParEvaluation = async (args) => {
  try {
    const accessible = await getAccessibleEvaluation(
      args?.jeton,
      args?.evaluationId,
    );
    if (accessible.success === false) return accessible;

    const { evaluation } = accessible;

    const notes = await Note.findAll({
      where: { evaluationId: evaluation.id },
      attributes: ["id", "etudiantId", "valeur", "commentaire"],
      order: [["etudiantId", "ASC"]],
    });

    return {
      success: true,
      message: "Notes retrieved successfully.",
      evaluation: {
        id: evaluation.id,
        titre: evaluation.titre,
        matiereId: evaluation.matiereId,
        classe: evaluation.classe,
        bareme: String(evaluation.bareme),
        coefficient: String(evaluation.coefficient),
      },
      totalNotes: notes.length,
      gradedNotes: notes.filter((n) => n.valeur !== null).length,
      notes: notes.map(formatNote),
    };
  } catch (error) {
    console.error("Obtenir Notes Par Evaluation Error:", error);

    return {
      success: false,
      message: "An error occurred while retrieving the notes.",
      notes: [],
    };
  }
};

// ─── 5. obtenirNotesParEtudiant ──────────────────────────────────────
// A student sees only their own notes; a teacher or admin may query any
// student by passing etudiantId.

const obtenirNotesParEtudiant = async (args) => {
  try {
    const caller = requireAnyUser(args?.jeton);
    if (caller.success === false) return caller;

    let etudiantId;

    if (caller.role === "etudiant") {
      // Students can only query their own notes
      etudiantId = caller.idUtilisateur;
    } else if (caller.role === "enseignant" || caller.role === "admin") {
      etudiantId = Number(args?.etudiantId);

      if (!Number.isInteger(etudiantId) || etudiantId <= 0) {
        return {
          success: false,
          message: "A valid etudiantId is required.",
        };
      }
    } else {
      return { success: false, message: "Unauthorized." };
    }

    // Optional filters
    const evalWhere = {};

    if (args?.matiereId) {
      const mid = Number(args.matiereId);
      if (Number.isInteger(mid) && mid > 0) evalWhere.matiereId = mid;
    }
    if (args?.semestre) {
      const s = Number(args.semestre);
      if (s === 1 || s === 2) evalWhere.semestre = s;
    }
    if (args?.anneeUniversitaire) {
      evalWhere.anneeUniversitaire = String(args.anneeUniversitaire).trim();
    }

    const notes = await Note.findAll({
      where: { etudiantId },
      include: [
        {
          model: Evaluation,
          as: "evaluation",
          where: evalWhere,
          attributes: [
            "id",
            "matiereId",
            "enseignantId",
            "titre",
            "typeEvaluation",
            "classe",
            "bareme",
            "coefficient",
            "dateEvaluation",
            "semestre",
            "anneeUniversitaire",
          ],
          required: true,
        },
      ],
      attributes: ["id", "valeur", "commentaire"],
      order: [["id", "DESC"]],
    });

    return {
      success: true,
      message: "Notes retrieved successfully.",
      etudiantId,
      totalNotes: notes.length,
      gradedNotes: notes.filter((n) => n.valeur !== null).length,
      notes: notes.map((n) => ({
        id: n.id,
        valeur: n.valeur !== null ? String(n.valeur) : "",
        commentaire: n.commentaire || "",
        evaluation: {
          id: n.evaluation.id,
          matiereId: n.evaluation.matiereId,
          enseignantId: n.evaluation.enseignantId,
          titre: n.evaluation.titre,
          typeEvaluation: n.evaluation.typeEvaluation,
          classe: n.evaluation.classe,
          bareme: String(n.evaluation.bareme),
          coefficient: String(n.evaluation.coefficient),
          dateEvaluation: n.evaluation.dateEvaluation,
          semestre: n.evaluation.semestre,
          anneeUniversitaire: n.evaluation.anneeUniversitaire,
        },
      })),
    };
  } catch (error) {
    console.error("Obtenir Notes Par Etudiant Error:", error);

    return {
      success: false,
      message: "An error occurred while retrieving the notes.",
      notes: [],
    };
  }
};

// ─── 6. supprimerNote ────────────────────────────────────────────────

const supprimerNote = async (args) => {
  try {
    const owned = await getOwnedEvaluation(args?.jeton, args?.evaluationId);
    if (owned.success === false) return owned;

    const { evaluation } = owned;

    const etudiantId = Number(args?.etudiantId);

    if (!Number.isInteger(etudiantId) || etudiantId <= 0) {
      return { success: false, message: "A valid etudiantId is required." };
    }

    const deleted = await Note.destroy({
      where: { evaluationId: evaluation.id, etudiantId },
    });

    if (deleted === 0) {
      return {
        success: false,
        message: "Note not found for this student and evaluation.",
      };
    }

    return {
      success: true,
      message: "Note deleted successfully.",
    };
  } catch (error) {
    console.error("Supprimer Note Error:", error);

    return {
      success: false,
      message: "An error occurred while deleting the note.",
    };
  }
};

module.exports = {
  saisirNote,
  saisirNotesEnMasse,
  modifierNote,
  obtenirNotesParEvaluation,
  obtenirNotesParEtudiant,
  supprimerNote,
};
