const {
  Matiere,
  EnseignantMatiere,
  EnseignantSpecialite,
} = require("../models");
const { NIVEAUX, FILIERES, SPECIALITES } = require("../config/classes");
const { Op } = require("sequelize");
const authClient = require("../services/authClient");
const { authenticate } = require("../services/authorization");

const MAX_COEFFICIENT = 5;
// Validates niveau ("1" | "2" | "3" | "M"), filiere and specialite.
// Returns { niveau, filiere, specialite } or { error }.
const parseClasse = (args) => {
  const niveau = String(args?.niveau ?? "")
    .trim()
    .toUpperCase();
  const filiere = String(args?.filiere ?? "")
    .trim()
    .toUpperCase();
  const specialite = String(args?.specialite ?? "").trim();

  if (!NIVEAUX.includes(niveau)) {
    return { error: "Level (niveau) must be 1, 2, 3 or M (Master)." };
  }
  if (!FILIERES[filiere]) {
    return {
      error: `Filiere must be one of: ${Object.keys(FILIERES).join(", ")}.`,
    };
  }
  if (!FILIERES[filiere].niveaux.includes(niveau)) {
    return { error: "This filiere does not exist at this level." };
  }
  if (!FILIERES[filiere].specialites.includes(specialite)) {
    return { error: "Invalid specialty for this filiere." };
  }
  return { niveau, filiere, specialite };
};

// Every write operation requires an admin token, verified by authentication-service.
// Returns null when allowed, or a ready-to-send failure response.
const requireAdmin = async (jeton) => {
  try {
    const result = await authClient.verifierAdmin(jeton);

    if (result?.succes) return null;

    return {
      success: false,
      message:
        result?.message || "Unauthorized: administrator access required.",
    };
  } catch (error) {
    console.error("Auth service unreachable:", error);

    return {
      success: false,
      message: "Authentication service unavailable. Please try again later.",
    };
  }
};

// Every read operation requires an authenticated token (any role), verified
// by authentication-service via SOAP. Returns null when allowed, or a
// ready-to-send failure response.
const requireAuthenticated = async (jeton) => {
  try {
    const auth = await authenticate(jeton);
    if (!auth.ok) {
      return {
        success: false,
        message: auth.message,
      };
    }
    return null;
  } catch (error) {
    console.error("Auth service unreachable:", error);

    return {
      success: false,
      message: "Authentication service unavailable. Please try again later.",
    };
  }
};

const createMatiere = async (args) => {
  try {
    const denied = await requireAdmin(args?.jeton);
    if (denied) return denied;

    const { nom_matiere, coefficient, description } = args ?? {};

    const classe = parseClasse(args);
    if (classe.error) return { success: false, message: classe.error };

    // Validation
    if (typeof nom_matiere !== "string" || !nom_matiere.trim()) {
      return {
        success: false,
        message: "Subject name is required.",
      };
    }

    const parsedCoefficient = Number(coefficient);

    if (
      coefficient === undefined ||
      coefficient === null ||
      !Number.isFinite(parsedCoefficient) ||
      parsedCoefficient <= 0 ||
      parsedCoefficient > MAX_COEFFICIENT
    ) {
      return {
        success: false,
        message: `Coefficient must be a positive number not greater than ${MAX_COEFFICIENT}.`,
      };
    }

    // Check that the subject does not already exist
    const existingMatiere = await Matiere.findOne({
      where: {
        nom_matiere: nom_matiere.trim(),
        niveau: classe.niveau,
        filiere: classe.filiere,
        specialite: classe.specialite,
      },
    });

    if (existingMatiere) {
      return {
        success: false,
        message: "This subject already exists.",
      };
    }

    // Create subject
    const matiere = await Matiere.create({
      nom_matiere: nom_matiere.trim(),
      coefficient: parsedCoefficient,
      description: description || null,
      niveau: classe.niveau,
      filiere: classe.filiere,
      specialite: classe.specialite,
    });

    return {
      success: true,
      message: "Subject created successfully.",
      matiere: {
        id: matiere.id,
        nom_matiere: matiere.nom_matiere,
        coefficient: String(matiere.coefficient),
        description: matiere.description || "",
        niveau: matiere.niveau,
        filiere: matiere.filiere,
        specialite: matiere.specialite,
      },
    };
  } catch (error) {
    console.error("Create Matiere Error:", error);

    return {
      success: false,
      message: "An error occurred while creating the subject.",
    };
  }
};

const getMatieres = async (args) => {
  try {
    // Authenticate the caller (any role: admin, enseignant, etudiant).
    const denied = await requireAuthenticated(args?.jeton);
    if (denied) {
      return {
        success: false,
        message: denied.message,
        currentPage: 1,
        totalPages: 0,
        totalItems: 0,
        totalCoefficients: 0,
        matieres: [],
      };
    }

    // Default pagination values
    const page = Number(args?.page ?? 1);
    const limit = Number(args?.limit ?? 5);
    const search = String(args?.search ?? "").trim();

    // Validate pagination parameters
    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      return {
        success: false,
        message: "Invalid pagination parameters.",
        currentPage: 1,
        totalPages: 0,
        totalItems: 0,
        totalCoefficients: 0,
        matieres: [],
      };
    }

    const offset = (page - 1) * limit;

    // Optional class filter (niveau + filiere + specialite)
    const classeWhere = {};

    const invalidFilter = (message) => ({
      success: false,
      message,
      currentPage: 1,
      totalPages: 0,
      totalItems: 0,
      totalCoefficients: 0,
      matieres: [],
    });

    const niveauArg = String(args?.niveau ?? "")
      .trim()
      .toUpperCase();
    if (niveauArg) {
      if (!NIVEAUX.includes(niveauArg)) {
        return invalidFilter("Level (niveau) must be 1, 2, 3 or M (Master).");
      }
      classeWhere.niveau = niveauArg;
    }

    const filiereArg = String(args?.filiere ?? "")
      .trim()
      .toUpperCase();
    if (filiereArg) {
      if (!FILIERES[filiereArg]) {
        return invalidFilter(
          `Filiere must be one of: ${Object.keys(FILIERES).join(", ")}.`,
        );
      }
      classeWhere.filiere = filiereArg;
    }

    const specialiteArg = String(args?.specialite ?? "").trim();
    if (specialiteArg) {
      if (!SPECIALITES.includes(specialiteArg)) {
        return invalidFilter("Invalid specialty.");
      }
      classeWhere.specialite = specialiteArg;
    }

    // Search filter
    const where = { ...classeWhere };

    if (search) {
      where.nom_matiere = {
        [Op.iLike]: `%${search}%`,
      };
    }

    // Retrieve paginated and filtered subjects
    const result = await Matiere.findAndCountAll({
      attributes: [
        "id",
        "nom_matiere",
        "coefficient",
        "description",
        "niveau",
        "filiere",
        "specialite",
      ],
      where,
      order: [["nom_matiere", "ASC"]],
      limit,
      offset,
    });

    const totalPages = Math.ceil(result.count / limit);

    // Sum of coefficients over the selected class (ignores search and pagination)
    const totalCoefficients =
      Number(await Matiere.sum("coefficient", { where: classeWhere })) || 0;

    return {
      success: true,
      message: "Subjects retrieved successfully.",
      currentPage: page,
      totalPages,
      totalItems: result.count,
      totalCoefficients,
      matieres: result.rows.map((matiere) => ({
        id: matiere.id,
        nom_matiere: matiere.nom_matiere,
        coefficient: String(matiere.coefficient),
        description: matiere.description || "",
        niveau: matiere.niveau,
        filiere: matiere.filiere,
        specialite: matiere.specialite,
      })),
    };
  } catch (error) {
    console.error("Get Matieres Error:", error);

    return {
      success: false,
      message: "An error occurred while retrieving subjects.",
      currentPage: 1,
      totalPages: 0,
      totalItems: 0,
      totalCoefficients: 0,
      matieres: [],
    };
  }
};

const assignEnseignantToMatiere = async (args) => {
  try {
    const enseignantId = Number(args?.enseignantId);
    const matiereId = Number(args?.matiereId);

    const parseBoolean = (value) => {
      if (value === true || value === "true" || value === 1 || value === "1") {
        return true;
      }

      if (
        value === false ||
        value === "false" ||
        value === 0 ||
        value === "0"
      ) {
        return false;
      }

      return null;
    };

    const isResponsable = parseBoolean(args?.isResponsable);
    const isCoEnseignant = parseBoolean(args?.isCoEnseignant);
    const isTP = parseBoolean(args?.isTP);

    if (
      !Number.isInteger(enseignantId) ||
      enseignantId <= 0 ||
      !Number.isInteger(matiereId) ||
      matiereId <= 0
    ) {
      return {
        success: false,
        message: "enseignantId and matiereId must be positive integers.",
      };
    }

    if (isResponsable === null || isCoEnseignant === null || isTP === null) {
      return {
        success: false,
        message:
          "isResponsable, isCoEnseignant and isTP must be Boolean values.",
      };
    }

    // One role per assignment: Responsable, Co-enseignant or TP
    if ([isResponsable, isCoEnseignant, isTP].filter(Boolean).length !== 1) {
      return {
        success: false,
        message: "Choose exactly one role: responsible, co-teacher or TP.",
      };
    }

    // Verify the teacher in authentication-service (separate database).
    // The admin's token is forwarded; auth-service checks it too.
    // auth-service answers succes=true ONLY when the user exists, has the
    // "enseignant" role and an active account (userController.verifierEnseignant).
    // Fail closed: anything other than an explicit boolean true is a refusal.
    let verification;

    try {
      verification = await authClient.verifierEnseignant(
        args?.jeton,
        enseignantId,
      );
    } catch (error) {
      console.error("Auth service unreachable:", error);

      return {
        success: false,
        message: "Authentication service unavailable. Please try again later.",
      };
    }

    if (verification?.succes !== true) {
      return {
        success: false,
        message: verification?.message || "Teacher verification failed.",
      };
    }

    const matiere = await Matiere.findByPk(matiereId);

    if (!matiere) {
      return {
        success: false,
        message: "Subject not found.",
      };
    }

    // The teacher must have the specialty required by the subject
    const hasSpecialite = await EnseignantSpecialite.findOne({
      where: { enseignantId, specialite: matiere.specialite },
    });

    if (!hasSpecialite) {
      return {
        success: false,
        message: `Teacher does not have the required specialty: ${matiere.specialite}.`,
      };
    }

    // A subject can only have one responsible teacher
    if (isResponsable) {
      const otherResponsable = await EnseignantMatiere.findOne({
        where: {
          matiereId,
          isResponsable: true,
          enseignantId: { [Op.ne]: enseignantId },
        },
      });

      if (otherResponsable) {
        return {
          success: false,
          message: "This subject already has a responsible teacher.",
        };
      }
    }

    // One row per (teacher, subject): re-assigning updates the role in place.
    // The unique index uq_enseignant_matiere makes findOrCreate race-safe.
    const [assignment, created] = await EnseignantMatiere.findOrCreate({
      where: {
        enseignantId,
        matiereId,
      },
      defaults: {
        isResponsable,
        isCoEnseignant,
        isTP,
      },
    });

    if (!created) {
      await assignment.update({
        isResponsable,
        isCoEnseignant,
        isTP,
      });
    }

    return {
      success: true,
      message: created
        ? "Teacher assigned to subject successfully."
        : "Teacher assignment updated successfully.",
      assignment: {
        id: assignment.id,
        enseignantId: assignment.enseignantId,
        matiereId: assignment.matiereId,
        isResponsable: assignment.isResponsable,
        isCoEnseignant: assignment.isCoEnseignant,
        isTP: assignment.isTP,
      },
    };
  } catch (error) {
    console.error("Assign Enseignant To Matiere Error:", error);

    return {
      success: false,
      message: "An error occurred while assigning the teacher to the subject.",
    };
  }
};
const updateMatiere = async (args) => {
  try {
    const denied = await requireAdmin(args?.jeton);
    if (denied) return denied;

    const id = Number(args?.id);
    const { nom_matiere, coefficient, description } = args ?? {};

    const classe = parseClasse(args);
    if (classe.error) return { success: false, message: classe.error };

    if (!Number.isInteger(id) || id <= 0) {
      return {
        success: false,
        message: "A valid subject ID is required.",
      };
    }

    if (typeof nom_matiere !== "string" || !nom_matiere.trim()) {
      return {
        success: false,
        message: "Subject name is required.",
      };
    }

    const parsedCoefficient = Number(coefficient);

    if (
      coefficient === undefined ||
      coefficient === null ||
      !Number.isFinite(parsedCoefficient) ||
      parsedCoefficient <= 0 ||
      parsedCoefficient > MAX_COEFFICIENT
    ) {
      return {
        success: false,
        message: `Coefficient must be a positive number not greater than ${MAX_COEFFICIENT}.`,
      };
    }

    const matiere = await Matiere.findByPk(id);

    if (!matiere) {
      return {
        success: false,
        message: "Subject not found.",
      };
    }

    const normalizedName = nom_matiere.trim();

    const existingMatiere = await Matiere.findOne({
      where: {
        nom_matiere: normalizedName,
        niveau: classe.niveau,
        filiere: classe.filiere,
        specialite: classe.specialite,
      },
    });

    if (existingMatiere && existingMatiere.id !== id) {
      return {
        success: false,
        message: "Another subject already uses this name.",
      };
    }

    // Changing the specialty must not leave assigned teachers who lack the new
    // one. Only checked when the specialty actually changes, so ordinary edits
    // (name, coefficient...) are never blocked by older inconsistent rows.
    if (matiere.specialite !== classe.specialite) {
      const assignments = await EnseignantMatiere.findAll({
        where: { matiereId: id },
        attributes: ["enseignantId"],
      });

      if (assignments.length > 0) {
        const teacherIds = [...new Set(assignments.map((a) => a.enseignantId))];

        const qualified = await EnseignantSpecialite.findAll({
          where: {
            enseignantId: { [Op.in]: teacherIds },
            specialite: classe.specialite,
          },
          attributes: ["enseignantId"],
        });

        const qualifiedIds = new Set(qualified.map((q) => q.enseignantId));
        const unqualified = teacherIds.filter((t) => !qualifiedIds.has(t));

        if (unqualified.length > 0) {
          return {
            success: false,
            message:
              `Cannot change the specialty: assigned teacher(s) ${unqualified.join(", ")} ` +
              `do not have the specialty "${classe.specialite}". ` +
              "Unassign them or update their specialties first.",
          };
        }
      }
    }

    await matiere.update({
      nom_matiere: normalizedName,
      coefficient: parsedCoefficient,
      description: description?.trim() || null,
      niveau: classe.niveau,
      filiere: classe.filiere,
      specialite: classe.specialite,
    });

    return {
      success: true,
      message: "Subject updated successfully.",
      matiere: {
        id: matiere.id,
        nom_matiere: matiere.nom_matiere,
        coefficient: String(matiere.coefficient),
        description: matiere.description || "",
        niveau: matiere.niveau,
        filiere: matiere.filiere,
        specialite: matiere.specialite,
      },
    };
  } catch (error) {
    console.error("Update Matiere Error:", error);

    return {
      success: false,
      message: "An error occurred while updating the subject.",
    };
  }
};

const deleteMatiere = async (args) => {
  let transaction = null;

  try {
    const id = Number(args?.id);

    // Validate before opening a transaction: nothing to roll back
    if (!Number.isInteger(id) || id <= 0) {
      return {
        success: false,
        message: "A valid subject ID is required.",
      };
    }

    const denied = await requireAdmin(args?.jeton);
    if (denied) return denied;

    transaction = await Matiere.sequelize.transaction();

    const matiere = await Matiere.findByPk(id, { transaction });

    if (!matiere) {
      await transaction.rollback();
      transaction = null;

      return {
        success: false,
        message: "Subject not found.",
      };
    }

    // Delete related teacher assignments
    const deletedAssignments = await EnseignantMatiere.destroy({
      where: { matiereId: id },
      transaction,
    });

    // Delete subject
    await matiere.destroy({ transaction });

    await transaction.commit();
    transaction = null; // committed: catch must never roll back

    return {
      success: true,
      message: "Subject and related assignments deleted successfully.",
      deletedAssignments,
    };
  } catch (error) {
    // Roll back only if a transaction is still open
    if (transaction) {
      try {
        await transaction.rollback();
      } catch (rollbackError) {
        console.error("Delete Matiere Rollback Error:", rollbackError);
      }
    }

    console.error("Delete Matiere Error:", error);

    return {
      success: false,
      message: "An error occurred while deleting the subject.",
    };
  }
};

const getEnseignantsByMatiere = async (args) => {
  try {
    // Authenticate the caller (any role).
    const denied = await requireAuthenticated(args?.jeton);
    if (denied) {
      return {
        success: false,
        message: denied.message,
        totalEnseignants: 0,
        enseignants: [],
      };
    }

    const matiereId = Number(args?.matiereId);

    // Validate subject ID
    if (!Number.isInteger(matiereId) || matiereId <= 0) {
      return {
        success: false,
        message: "A valid subject ID is required.",
        totalEnseignants: 0,
        enseignants: [],
      };
    }

    // Check if subject exists
    const matiere = await Matiere.findByPk(matiereId);

    if (!matiere) {
      return {
        success: false,
        message: "Subject not found.",
        totalEnseignants: 0,
        enseignants: [],
      };
    }

    // Retrieve teachers assigned to this subject
    const assignments = await EnseignantMatiere.findAll({
      where: { matiereId },
      attributes: ["enseignantId", "isResponsable", "isCoEnseignant", "isTP"],
      order: [["enseignantId", "ASC"]],
    });

    return {
      success: true,
      message: "Teachers retrieved successfully.",
      matiere: {
        id: matiere.id,
        nom_matiere: matiere.nom_matiere,
      },
      totalEnseignants: assignments.length,
      enseignants: assignments.map((assignment) => ({
        enseignantId: assignment.enseignantId,
        isResponsable: assignment.isResponsable,
        isCoEnseignant: assignment.isCoEnseignant,
        isTP: assignment.isTP,
      })),
    };
  } catch (error) {
    console.error("Get Enseignants By Matiere Error:", error);

    return {
      success: false,
      message: "An error occurred while retrieving teachers.",
      totalEnseignants: 0,
      enseignants: [],
    };
  }
};

const getMatieresByEnseignant = async (args) => {
  try {
    // Authenticate the caller (any role).
    const denied = await requireAuthenticated(args?.jeton);
    if (denied) {
      return {
        success: false,
        message: denied.message,
        totalMatieres: 0,
        matieres: [],
      };
    }

    const enseignantId = Number(args?.enseignantId);

    // Validate teacher ID
    if (!Number.isInteger(enseignantId) || enseignantId <= 0) {
      return {
        success: false,
        message: "A valid teacher ID is required.",
        totalMatieres: 0,
        matieres: [],
      };
    }

    // Retrieve teacher assignments
    const assignments = await EnseignantMatiere.findAll({
      where: { enseignantId },
      attributes: ["matiereId", "isResponsable", "isCoEnseignant", "isTP"],
    });

    // No assigned subjects
    if (assignments.length === 0) {
      return {
        success: true,
        message: "No subjects assigned to this teacher.",
        enseignantId,
        totalMatieres: 0,
        matieres: [],
      };
    }

    // Extract subject IDs
    const matiereIds = assignments.map((assignment) => assignment.matiereId);

    // Retrieve subjects
    const matieres = await Matiere.findAll({
      where: {
        id: {
          [Op.in]: matiereIds,
        },
      },
      attributes: [
        "id",
        "nom_matiere",
        "coefficient",
        "description",
        "niveau",
        "filiere",
        "specialite",
      ],
      order: [["nom_matiere", "ASC"]],
    });

    // Match each subject with its assignment roles
    const assignmentMap = new Map(
      assignments.map((assignment) => [assignment.matiereId, assignment]),
    );

    return {
      success: true,
      message: "Teacher's subjects retrieved successfully.",
      enseignantId,
      totalMatieres: matieres.length,
      matieres: matieres.map((matiere) => {
        const assignment = assignmentMap.get(matiere.id);

        return {
          id: matiere.id,
          nom_matiere: matiere.nom_matiere,
          coefficient: String(matiere.coefficient),
          description: matiere.description || "",
          niveau: matiere.niveau,
          filiere: matiere.filiere,
          specialite: matiere.specialite,
          isResponsable: assignment.isResponsable,
          isCoEnseignant: assignment.isCoEnseignant,
          isTP: assignment.isTP,
        };
      }),
    };
  } catch (error) {
    console.error("Get Matieres By Enseignant Error:", error);

    return {
      success: false,
      message: "An error occurred while retrieving the teacher's subjects.",
      totalMatieres: 0,
      matieres: [],
    };
  }
};

// Removes one teacher's assignment to one subject (admin only)
const removeEnseignantFromMatiere = async (args) => {
  try {
    const denied = await requireAdmin(args?.jeton);
    if (denied) return denied;

    const enseignantId = Number(args?.enseignantId);
    const matiereId = Number(args?.matiereId);

    if (
      !Number.isInteger(enseignantId) ||
      enseignantId <= 0 ||
      !Number.isInteger(matiereId) ||
      matiereId <= 0
    ) {
      return {
        success: false,
        message: "enseignantId and matiereId must be positive integers.",
      };
    }

    const deleted = await EnseignantMatiere.destroy({
      where: { enseignantId, matiereId },
    });

    if (deleted === 0) {
      return {
        success: false,
        message: "Assignment not found.",
      };
    }

    return {
      success: true,
      message: "Teacher assignment removed successfully.",
    };
  } catch (error) {
    console.error("Remove Enseignant From Matiere Error:", error);

    return {
      success: false,
      message: "An error occurred while removing the assignment.",
    };
  }
};

// Replaces the specialties of one teacher (admin only)
const setEnseignantSpecialites = async (args) => {
  try {
    const denied = await requireAdmin(args?.jeton);
    if (denied) return denied;

    const enseignantId = Number(args?.enseignantId);

    if (!Number.isInteger(enseignantId) || enseignantId <= 0) {
      return {
        success: false,
        message: "A valid teacher ID is required.",
      };
    }

    const raw = args?.specialites;
    const specialites = [
      ...new Set(
        (Array.isArray(raw) ? raw : raw === undefined ? [] : [raw])
          .map((x) => String(x).trim())
          .filter(Boolean),
      ),
    ];

    if (specialites.some((sp) => !SPECIALITES.includes(sp))) {
      return { success: false, message: "Invalid specialty." };
    }

    let verification;

    try {
      verification = await authClient.verifierEnseignant(
        args?.jeton,
        enseignantId,
      );
    } catch (error) {
      console.error("Auth service unreachable:", error);

      return {
        success: false,
        message: "Authentication service unavailable. Please try again later.",
      };
    }

    if (!verification?.succes) {
      return {
        success: false,
        message: verification?.message || "Teacher verification failed.",
      };
    }

    // A specialty that is being REMOVED must not be required by a subject this
    // teacher is still assigned to. Only removals are checked: adding a specialty,
    // or keeping an old inconsistent one, is never blocked.
    let blockedMessage = null;

    await EnseignantSpecialite.sequelize.transaction(async (transaction) => {
      const current = await EnseignantSpecialite.findAll({
        where: { enseignantId },
        attributes: ["specialite"],
        transaction,
      });

      const removed = current
        .map((row) => row.specialite)
        .filter((sp) => !specialites.includes(sp));

      if (removed.length > 0) {
        const assignments = await EnseignantMatiere.findAll({
          where: { enseignantId },
          attributes: ["matiereId"],
          transaction,
        });

        if (assignments.length > 0) {
          const blocking = await Matiere.findAll({
            where: {
              id: { [Op.in]: assignments.map((a) => a.matiereId) },
              specialite: { [Op.in]: removed },
            },
            attributes: ["nom_matiere", "specialite"],
            order: [["nom_matiere", "ASC"]],
            transaction,
          });

          if (blocking.length > 0) {
            const shown = blocking
              .slice(0, 3)
              .map((m) => `"${m.nom_matiere}" (${m.specialite})`)
              .join(", ");
            const more =
              blocking.length > 3 ? ` and ${blocking.length - 3} more` : "";

            blockedMessage =
              "Cannot remove a specialty still required by assigned subjects: " +
              `${shown}${more}. Unassign the teacher from them first.`;
            return; // nothing written: the transaction ends without changes
          }
        }
      }

      await EnseignantSpecialite.destroy({
        where: { enseignantId },
        transaction,
      });

      if (specialites.length > 0) {
        await EnseignantSpecialite.bulkCreate(
          specialites.map((specialite) => ({ enseignantId, specialite })),
          { transaction },
        );
      }
    });

    if (blockedMessage) {
      return { success: false, message: blockedMessage };
    }

    return {
      success: true,
      message: "Teacher specialties updated successfully.",
    };
  } catch (error) {
    console.error("Set Enseignant Specialites Error:", error);

    return {
      success: false,
      message: "An error occurred while updating the specialties.",
    };
  }
};

// Specialties of every teacher: one row per (teacher, specialty)
const getEnseignantSpecialites = async (args) => {
  try {
    // Authenticate the caller (any role).
    const denied = await requireAuthenticated(args?.jeton);
    if (denied) {
      return {
        success: false,
        message: denied.message,
        specialites: [],
      };
    }

    const rows = await EnseignantSpecialite.findAll({
      attributes: ["enseignantId", "specialite"],
      order: [
        ["enseignantId", "ASC"],
        ["specialite", "ASC"],
      ],
    });

    return {
      success: true,
      message: "Specialties retrieved successfully.",
      specialites: rows.map((r) => ({
        enseignantId: r.enseignantId,
        specialite: r.specialite,
      })),
    };
  } catch (error) {
    console.error("Get Enseignant Specialites Error:", error);

    return {
      success: false,
      message: "An error occurred while retrieving the specialties.",
      specialites: [],
    };
  }
};

module.exports = {
  createMatiere,
  getMatieres,
  assignEnseignantToMatiere,
  updateMatiere,
  deleteMatiere,
  getEnseignantsByMatiere,
  getMatieresByEnseignant,
  removeEnseignantFromMatiere,
  setEnseignantSpecialites,
  getEnseignantSpecialites,
};
