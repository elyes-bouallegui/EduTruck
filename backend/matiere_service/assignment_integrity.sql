-- =====================================================================
-- EduTruck - enseignant_matieres integrity (PostgreSQL)
-- Run the parts separately. Parts A and B are READ-ONLY.
-- =====================================================================

-- ---------------------------------------------------------------------
-- PART A - matiere_db (read-only diagnostics)
-- ---------------------------------------------------------------------

-- A1. The rows you reported. WHEN were they created?
--     Compare "createdAt" with the date the verifierEnseignant check was added
--     (git log -S"verifierEnseignant" -- controllers/matiereController.js).
--     Older than that = legacy rows written before the check existed.
SELECT id, "enseignantId", "matiereId", "isResponsable", "isTP", "isCoEnseignant", "createdAt"
FROM enseignant_matieres
WHERE "enseignantId" IN (1, 6, 23)
ORDER BY "createdAt";

-- A2. Every teacher id referenced (cross-check these ids in Part B)
SELECT "enseignantId", COUNT(*) AS nb_affectations
FROM enseignant_matieres
GROUP BY "enseignantId"
ORDER BY "enseignantId";

-- A3. Duplicate (teacher, subject) pairs. MUST return 0 rows before Part C.
SELECT "enseignantId", "matiereId", COUNT(*) AS nb, array_agg(id ORDER BY id) AS ids
FROM enseignant_matieres
GROUP BY "enseignantId", "matiereId"
HAVING COUNT(*) > 1;

-- A4. Assignments pointing to a subject that no longer exists
SELECT em.*
FROM enseignant_matieres em
LEFT JOIN matieres m ON m.id = em."matiereId"
WHERE m.id IS NULL;

-- A5. Teacher lacks the specialty required by the subject
SELECT em.id, em."enseignantId", m.id AS matiere_id, m.nom_matiere, m.specialite AS specialite_requise
FROM enseignant_matieres em
JOIN matieres m ON m.id = em."matiereId"
WHERE NOT EXISTS (
  SELECT 1 FROM enseignant_specialites es
  WHERE es."enseignantId" = em."enseignantId" AND es.specialite = m.specialite
);

-- A6. Indexes already on the table. If a unique index on ("enseignantId","matiereId")
--     already exists under ANOTHER name, skip Part C (it would create a second one).
SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'enseignant_matieres';

-- ---------------------------------------------------------------------
-- PART B - authentication_db (read-only; run it in THAT database)
-- Adjust the table name to your Utilisateur model (tableName option).
-- Expected from your report: id 1 -> role 'admin'; ids 6 and 23 -> no row.
-- ---------------------------------------------------------------------
-- SELECT "idUtilisateur", role, actif FROM utilisateurs WHERE "idUtilisateur" IN (1, 6, 23);
-- SELECT DISTINCT role FROM utilisateurs;  -- the audit assumes ONLY: admin, enseignant, etudiant
-- SELECT MIN("idUtilisateur"), MAX("idUtilisateur"), COUNT(*) FROM utilisateurs;  -- was the table reset/re-seeded?

-- ---------------------------------------------------------------------
-- PART C - migration: enforce "one assignment per (teacher, subject)"
-- Run ONLY after A3 returns 0 rows (use scripts/auditAssignments.js --apply
-- to quarantine identical duplicates first).
-- If your app uses sequelize.sync({ alter: true }) the model change creates the
-- same index on start-up; with plain sync() it does NOT touch existing tables,
-- so run this statement once.
-- ---------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_enseignant_matiere
  ON enseignant_matieres ("enseignantId", "matiereId");

-- ---------------------------------------------------------------------
-- PART D - review / restore rows moved by auditAssignments.js --apply
-- ---------------------------------------------------------------------
-- SELECT * FROM enseignant_matieres_quarantine ORDER BY "quarantinedAt" DESC;
--
-- Restore one row (only if the teacher is valid again, e.g. account re-created
-- with the same id). Do this BEFORE re-running the audit, or it will be flagged again:
-- INSERT INTO enseignant_matieres (id, "enseignantId", "matiereId", "isResponsable", "isTP", "isCoEnseignant", "createdAt")
-- SELECT id, "enseignantId", "matiereId", "isResponsable", "isTP", "isCoEnseignant", "createdAt"
-- FROM enseignant_matieres_quarantine WHERE id = 123;
-- DELETE FROM enseignant_matieres_quarantine WHERE id = 123;
