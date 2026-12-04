const { Evaluation, Note } = require("../models");
const { Op } = require("sequelize");
const {
  requireEtudiant,
  requireEnseignantOrAdmin,
  requireAnyUser,
} = require("../middleware/auth");

// ─── Math helpers ────────────────────────────────────────────────────

const mean = (arr) =>
  arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

const median = (sorted) => {
  if (!sorted.length) return 0;

  const mid = Math.floor(sorted.length / 2);

  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const stdDev = (arr) => {
  if (arr.length < 2) return 0;

  const m = mean(arr);

  return Math.sqrt(mean(arr.map((x) => (x - m) ** 2)));
};

// Scale a raw note value to /20 using the evaluation's bareme.
const scaleTo20 = (valeur, bareme) => (bareme > 0 ? (valeur / bareme) * 20 : 0);

// Weighted moyenne (/20) from a list of { valeur, coefficient, bareme }.
// Notes with valeur === null are skipped.  Returns null if nothing is graded.
const weightedMoyenne = (notesWithEval) => {
  const valid = notesWithEval.filter(
    (n) => n.valeur !== null && n.valeur !== undefined,
  );

  if (!valid.length) return null;

  const totalWeight = valid.reduce((sum, n) => sum + Number(n.coefficient), 0);

  if (totalWeight === 0) return null;

  const totalScore = valid.reduce(
    (sum, n) =>
      sum +
      scaleTo20(Number(n.valeur), Number(n.bareme)) * Number(n.coefficient),
    0,
  );

  return totalScore / totalWeight;
};

// ─── 1. calculerMoyenneEtudiant ──────────────────────────────────────

const calculerMoyenneEtudiant = async (args) => {
  try {
    const caller = requireAnyUser(args?.jeton);
    if (caller.success === false) return caller;

    let etudiantId;

    if (caller.role === "etudiant") {
      // Students can only query their own average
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

    // Optional evaluation filters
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

    // Fetch the student's notes joined with their evaluations
    const notes = await Note.findAll({
      where: { etudiantId },
      include: [
        {
          model: Evaluation,
          as: "evaluation",
          where: evalWhere,
          attributes: ["coefficient", "bareme", "matiereId"],
          required: true,
        },
      ],
      attributes: ["valeur"],
    });

    if (!notes.length) {
      return {
        success: true,
        message: "No notes found for this student with the given filters.",
        etudiantId,
        moyenne: null,
        totalEvaluations: 0,
        gradedEvaluations: 0,
      };
    }

    const notesWithEval = notes.map((n) => ({
      valeur: n.valeur,
      coefficient: n.evaluation.coefficient,
      bareme: n.evaluation.bareme,
    }));

    const moyenne = weightedMoyenne(notesWithEval);
    const graded = notesWithEval.filter(
      (n) => n.valeur !== null && n.valeur !== undefined,
    ).length;

    return {
      success: true,
      message: "Student average calculated successfully.",
      etudiantId,
      moyenne: moyenne !== null ? Number(moyenne.toFixed(2)) : null,
      totalEvaluations: notes.length,
      gradedEvaluations: graded,
      missingEvaluations: notes.length - graded,
    };
  } catch (error) {
    console.error("Calculer Moyenne Etudiant Error:", error);

    return {
      success: false,
      message: "An error occurred while calculating the student average.",
    };
  }
};

// ─── 2. calculerMoyenneClasse ────────────────────────────────────────

const calculerMoyenneClasse = async (args) => {
  try {
    const caller = await requireEnseignantOrAdmin(args?.jeton);
    if (caller.success === false) return caller;

    const classe = String(args?.classe ?? "").trim();

    if (!classe) {
      return { success: false, message: "classe is required." };
    }

    const evalWhere = { classe };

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

    // All notes for evaluations in this class
    const notes = await Note.findAll({
      include: [
        {
          model: Evaluation,
          as: "evaluation",
          where: evalWhere,
          attributes: ["coefficient", "bareme"],
          required: true,
        },
      ],
      attributes: ["etudiantId", "valeur"],
    });

    if (!notes.length) {
      return {
        success: true,
        message: "No notes found for this class with the given filters.",
        classe,
        moyenne: null,
        totalStudents: 0,
        gradedStudents: 0,
      };
    }

    // Group by student
    const byStudent = new Map();

    for (const n of notes) {
      if (!byStudent.has(n.etudiantId)) {
        byStudent.set(n.etudiantId, []);
      }
      byStudent.get(n.etudiantId).push({
        valeur: n.valeur,
        coefficient: n.evaluation.coefficient,
        bareme: n.evaluation.bareme,
      });
    }

    // Each student's moyenne
    const studentMoyennes = [];

    for (const studentNotes of byStudent.values()) {
      const m = weightedMoyenne(studentNotes);
      if (m !== null) studentMoyennes.push(m);
    }

    if (!studentMoyennes.length) {
      return {
        success: true,
        message: "No graded students found for this class.",
        classe,
        moyenne: null,
        totalStudents: byStudent.size,
        gradedStudents: 0,
      };
    }

    const classMoyenne = mean(studentMoyennes);

    return {
      success: true,
      message: "Class average calculated successfully.",
      classe,
      moyenne: Number(classMoyenne.toFixed(2)),
      totalStudents: byStudent.size,
      gradedStudents: studentMoyennes.length,
    };
  } catch (error) {
    console.error("Calculer Moyenne Classe Error:", error);

    return {
      success: false,
      message: "An error occurred while calculating the class average.",
    };
  }
};

// ─── 3. obtenirStatistiquesEvaluation ────────────────────────────────

const obtenirStatistiquesEvaluation = async (args) => {
  try {
    const caller = await requireEnseignantOrAdmin(args?.jeton);
    if (caller.success === false) return caller;

    const id = Number(args?.evaluationId);

    if (!Number.isInteger(id) || id <= 0) {
      return {
        success: false,
        message: "A valid evaluation ID is required.",
      };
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
          "Unauthorized: you can only view statistics for your own evaluations.",
      };
    }

    const notes = await Note.findAll({
      where: { evaluationId: id },
      attributes: ["valeur", "etudiantId"],
    });

    const totalNotes = notes.length;
    const gradedNotes = notes.filter(
      (n) => n.valeur !== null && n.valeur !== undefined,
    );

    const rawValues = gradedNotes.map((n) => Number(n.valeur));
    const values20 = gradedNotes.map((n) =>
      scaleTo20(Number(n.valeur), Number(evaluation.bareme)),
    );

    const sorted20 = [...values20].sort((a, b) => a - b);

    // Distribution on /20 scale: [0,5), [5,10), [10,15), [15,20]
    const buckets = [
      { range: "0-5", count: 0 },
      { range: "5-10", count: 0 },
      { range: "10-15", count: 0 },
      { range: "15-20", count: 0 },
    ];

    for (const v of values20) {
      if (v < 5) buckets[0].count++;
      else if (v < 10) buckets[1].count++;
      else if (v < 15) buckets[2].count++;
      else buckets[3].count++;
    }

    return {
      success: true,
      message: "Evaluation statistics retrieved successfully.",
      evaluation: {
        id: evaluation.id,
        titre: evaluation.titre,
        typeEvaluation: evaluation.typeEvaluation,
        classe: evaluation.classe,
        bareme: String(evaluation.bareme),
        coefficient: String(evaluation.coefficient),
      },
      totalStudents: totalNotes,
      gradedStudents: gradedNotes.length,
      missingStudents: totalNotes - gradedNotes.length,
      min: rawValues.length ? Number(Math.min(...rawValues).toFixed(2)) : null,
      max: rawValues.length ? Number(Math.max(...rawValues).toFixed(2)) : null,
      moyenne: rawValues.length ? Number(mean(rawValues).toFixed(2)) : null,
      moyenneSur20: values20.length ? Number(mean(values20).toFixed(2)) : null,
      medianeSur20: sorted20.length
        ? Number(median(sorted20).toFixed(2))
        : null,
      ecartTypeSur20: values20.length
        ? Number(stdDev(values20).toFixed(2))
        : null,
      distribution: buckets,
    };
  } catch (error) {
    console.error("Obtenir Statistiques Evaluation Error:", error);

    return {
      success: false,
      message: "An error occurred while retrieving the evaluation statistics.",
    };
  }
};

// ─── 4. obtenirStatistiquesMatiere ───────────────────────────────────

const obtenirStatistiquesMatiere = async (args) => {
  try {
    const caller = await requireEnseignantOrAdmin(args?.jeton);
    if (caller.success === false) return caller;

    const matiereId = Number(args?.matiereId);

    if (!Number.isInteger(matiereId) || matiereId <= 0) {
      return { success: false, message: "A valid matiereId is required." };
    }

    const evalWhere = { matiereId };

    if (args?.classe) {
      evalWhere.classe = String(args.classe).trim();
    }
    if (args?.semestre) {
      const s = Number(args.semestre);
      if (s === 1 || s === 2) evalWhere.semestre = s;
    }
    if (args?.anneeUniversitaire) {
      evalWhere.anneeUniversitaire = String(args.anneeUniversitaire).trim();
    }

    const evaluations = await Evaluation.findAll({
      where: evalWhere,
      attributes: [
        "id",
        "titre",
        "typeEvaluation",
        "bareme",
        "coefficient",
        "classe",
        "dateEvaluation",
      ],
      order: [["dateEvaluation", "ASC"]],
    });

    if (!evaluations.length) {
      return {
        success: true,
        message:
          "No evaluations found for this subject with the given filters.",
        matiereId,
        totalEvaluations: 0,
        totalNotes: 0,
        overallMoyenne: null,
        evaluations: [],
      };
    }

    // Fetch all notes for these evaluations in one query
    const evalIds = evaluations.map((e) => e.id);

    const notes = await Note.findAll({
      where: { evaluationId: { [Op.in]: evalIds } },
      attributes: ["evaluationId", "valeur"],
    });

    // Per-evaluation stats
    const perEval = evaluations.map((ev) => {
      const evNotes = notes.filter((n) => n.evaluationId === ev.id);
      const graded = evNotes
        .filter((n) => n.valeur !== null && n.valeur !== undefined)
        .map((n) => Number(n.valeur));

      const values20 = graded.map((v) => scaleTo20(v, Number(ev.bareme)));

      return {
        evaluationId: ev.id,
        titre: ev.titre,
        typeEvaluation: ev.typeEvaluation,
        classe: ev.classe,
        dateEvaluation: ev.dateEvaluation,
        totalStudents: evNotes.length,
        gradedStudents: graded.length,
        moyenne: graded.length ? Number(mean(graded).toFixed(2)) : null,
        moyenneSur20: values20.length
          ? Number(mean(values20).toFixed(2))
          : null,
      };
    });

    // Overall moyenne across all evaluations (weighted by evaluation coefficient)
    const allNotesWithEval = notes
      .filter((n) => n.valeur !== null && n.valeur !== undefined)
      .map((n) => {
        const ev = evaluations.find((e) => e.id === n.evaluationId);

        return {
          valeur: Number(n.valeur),
          coefficient: Number(ev.coefficient),
          bareme: Number(ev.bareme),
        };
      });

    const overallMoyenne = weightedMoyenne(allNotesWithEval);

    return {
      success: true,
      message: "Subject statistics retrieved successfully.",
      matiereId,
      totalEvaluations: evaluations.length,
      totalNotes: notes.length,
      overallMoyenne:
        overallMoyenne !== null ? Number(overallMoyenne.toFixed(2)) : null,
      evaluations: perEval,
    };
  } catch (error) {
    console.error("Obtenir Statistiques Matiere Error:", error);

    return {
      success: false,
      message: "An error occurred while retrieving the subject statistics.",
    };
  }
};

// ─── 5. obtenirClassementEtudiants ───────────────────────────────────

const obtenirClassementEtudiants = async (args) => {
  try {
    const caller = await requireEnseignantOrAdmin(args?.jeton);
    if (caller.success === false) return caller;

    const classe = String(args?.classe ?? "").trim();

    if (!classe) {
      return { success: false, message: "classe is required." };
    }

    const evalWhere = { classe };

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
      include: [
        {
          model: Evaluation,
          as: "evaluation",
          where: evalWhere,
          attributes: ["coefficient", "bareme"],
          required: true,
        },
      ],
      attributes: ["etudiantId", "valeur"],
    });

    if (!notes.length) {
      return {
        success: true,
        message: "No notes found for this class with the given filters.",
        classe,
        totalStudents: 0,
        rankedStudents: 0,
        classement: [],
      };
    }

    // Group by student and compute each moyenne
    const byStudent = new Map();

    for (const n of notes) {
      if (!byStudent.has(n.etudiantId)) {
        byStudent.set(n.etudiantId, []);
      }
      byStudent.get(n.etudiantId).push({
        valeur: n.valeur,
        coefficient: n.evaluation.coefficient,
        bareme: n.evaluation.bareme,
      });
    }

    const ranking = [];

    for (const [etudiantId, studentNotes] of byStudent) {
      const m = weightedMoyenne(studentNotes);

      if (m !== null) {
        ranking.push({
          etudiantId,
          moyenne: Number(m.toFixed(2)),
          totalEvaluations: studentNotes.length,
          gradedEvaluations: studentNotes.filter(
            (n) => n.valeur !== null && n.valeur !== undefined,
          ).length,
        });
      }
    }

    // Sort descending by moyenne
    ranking.sort((a, b) => b.moyenne - a.moyenne);

    // Assign ranks (tied students share the same rank)
    let rank = 0;
    let prevMoyenne = null;

    const classement = ranking.map((r, i) => {
      if (prevMoyenne === null || r.moyenne !== prevMoyenne) {
        rank = i + 1;
        prevMoyenne = r.moyenne;
      }

      return { ...r, rang: rank };
    });

    return {
      success: true,
      message: "Student ranking retrieved successfully.",
      classe,
      totalStudents: byStudent.size,
      rankedStudents: classement.length,
      classement,
    };
  } catch (error) {
    console.error("Obtenir Classement Etudiants Error:", error);

    return {
      success: false,
      message: "An error occurred while retrieving the student ranking.",
    };
  }
};

module.exports = {
  calculerMoyenneEtudiant,
  calculerMoyenneClasse,
  obtenirStatistiquesEvaluation,
  obtenirStatistiquesMatiere,
  obtenirClassementEtudiants,
};
