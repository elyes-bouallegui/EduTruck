# WHAT_I_DID — Database Migrations & Seeders

## Summary

Executed and fixed database migrations and seeders across all four EduTruck backend services (`authentication-service`, `etudiants-service`, `matiere_service`, and `notes-service`).

---

## Errors Encountered & Root Causes

1. **Missing `node_modules` in backend services**
   - Running `npm run db:migrate` failed with `'sequelize-cli' n’est pas reconnu...` because dependencies had not been installed in `backend/` or the service directories.

2. **Missing `.env` configuration files & missing `etudiants_db` database**
   - Running migrations and seeders failed with:
     `SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string`
   - `dotenv` found no `.env` files in `backend/authentication-service`, `backend/etudiants-service`, or `backend/matiere_service`, leaving `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and `DB_HOST` undefined.
   - Additionally, PostgreSQL had an empty `student_db`, whereas `backend/etudiants-service/.env.example` expects `etudiants_db`.

3. **`authentication-service`: Broken migration paths & model/schema mismatch**
   - `backend/authentication-service/package.json` pointed `db:migrate`, `db:migrate:undo`, and `db:migration:create` at non-existent `db/config.js` and `db/migrations` paths, failing with:
     `ERROR: Cannot find "...\backend\authentication-service\db\config.js". Have you run "sequelize init"?`
   - The actual files are `src/config/database-cli.js` and `migrations/`.
   - Furthermore, the only existing migration (`migrations/20261024131456-create-user-table.js`) unconditionally created a legacy `users` table (already present in `authentication_db` with an empty `SequelizeMeta`), while `src/models/Utilisateur.js` and `seeders/seedUsers.js` use the `utilisateurs` table (which had no migration at all for fresh databases).

4. **`matiere_service`: Missing npm scripts, missing initial migration, and non-idempotent update migration**
   - `backend/matiere_service/package.json` had no `db:migrate` or `db:seed` scripts.
   - Running `npx sequelize-cli db:migrate` failed with:
     `ERROR: la colonne « filiere » de la relation « matieres » existe déjà`
   - `matiere_db` already had the updated `matieres`, `enseignant_matieres`, and `enseignant_specialites` tables (without a `SequelizeMeta` record), while `migrations/20261128092032-update-matieres-and-create-enseignant-specialites.js` assumed `matieres` existed in its legacy `section` schema and had no preceding migration creating `matieres` / `enseignant_matieres` for fresh databases.
   - Also, `enseignant_matieres` in `matiere_db` was missing the `uq_enseignant_matiere` unique index defined in `src/models/EnseignantMatiere.js`.

---

## Fixes Applied

### Environment & Dependencies
- Installed npm dependencies in `backend/`, `backend/authentication-service/`, `backend/etudiants-service/`, `backend/matiere_service/`, and `backend/notes-service/`.
- Created gitignored local `.env` files for `authentication-service`, `etudiants-service`, and `matiere_service`, plus `.env.example` templates in `backend/authentication-service/.env.example` and `backend/matiere_service/.env.example`.
- Created the `etudiants_db` database in PostgreSQL.

### `backend/authentication-service`
- Updated `backend/authentication-service/package.json` scripts (`db:migrate`, `db:migrate:status`, `db:migrate:undo`, `db:migration:create`).
- Added `backend/authentication-service/.sequelizerc` pointing `config` to `src/config/database-cli.js`, `migrations-path` to `migrations`, and `seeders-path` to `seeders`.
- Updated `backend/authentication-service/src/config/database-cli.js` to export `development`, `test`, and `production`.
- Made `backend/authentication-service/migrations/20261024131456-create-user-table.js` idempotent (checks whether `users` already exists before creating/dropping, and cleans up `enum_users_role` on `down`).
- Added `backend/authentication-service/migrations/20261205120000-create-utilisateurs-table.js` matching `src/models/Utilisateur.js` (idempotent on existing `utilisateurs` table, creates it on fresh databases).

### `backend/matiere_service`
- Added `db:migrate`, `db:migrate:status`, `db:migrate:undo`, and `db:seed` scripts to `backend/matiere_service/package.json`.
- Updated `backend/matiere_service/src/config/database-cli.js` to load `.env` via `dotenv` (with fallbacks) and export `development`, `test`, and `production`.
- Added `backend/matiere_service/migrations/20261101000000-create-matieres-and-enseignant-matieres.js` to create `matieres` and `enseignant_matieres` if absent.
- Updated `backend/matiere_service/migrations/20261128092032-update-matieres-and-create-enseignant-specialites.js` to check column, index, and table existence before applying each DDL change.
- Added `backend/matiere_service/migrations/20261205120000-add-uq-enseignant-matiere.js` to ensure the unique index `uq_enseignant_matiere` exists on `enseignant_matieres ("enseignantId", "matiereId")`.

### `backend/notes-service`
- Created the `notes_db` database in PostgreSQL, local gitignored `backend/notes-service/.env`, and `backend/notes-service/.env.example`.
- Added `backend/notes-service/.sequelizerc` and `backend/notes-service/src/config/database-cli.js` (loading `.env` via `dotenv`, exporting `development`, `test`, and `production`).
- Added `db:migrate`, `db:migrate:status`, `db:migrate:undo`, and `db:seed` scripts to `backend/notes-service/package.json`.
- Added idempotent migration `backend/notes-service/migrations/20261205120000-create-evaluations-and-notes.js` matching `Evaluation.js`, `Note.js`, and `src/models/index.js` (including `enum_evaluations_typeEvaluation` and unique index `notes_evaluation_id_etudiant_id`).
- Added idempotent seeder `backend/notes-service/seeders/seedNotes.js` seeding 2 sample evaluations and 6 notes aligned with `matiere_db` and `authentication_db`.

---

## Verification

1. **Existing local databases (`authentication_db`, `etudiants_db`, `matiere_db`, `notes_db`)**:
   - `backend/authentication-service`: `npm run db:migrate`, `npm run db:migrate:status` (`up` for both migrations), and `npm run db:seed` (`Seed summary`: 3 teachers, 5 students created on initial seed; 8 skipped on re-run) all completed with exit code 0.
   - `backend/etudiants-service`: `npm run db:migrate` (`20261204120000-create-etudiants-table: migrated`) and `npm run db:migrate:status` (`up`) completed with exit code 0.
   - `backend/matiere_service`: `npm run db:migrate`, `npm run db:migrate:status` (`up` for all 3 migrations), and `npm run db:seed` (`Matières : 0 créée(s), 39 déjà présente(s). Enseignants semés : 1.`) all completed with exit code 0.
   - `backend/notes-service`: `npm run db:migrate` (`20261205120000-create-evaluations-and-notes: migrated`), `npm run db:migrate:status` (`up`), `npm run db:seed` (`2` evaluations and `6` notes created, `0` duplicated on re-run), and `sequelize.sync({ alter: true })` (`sync alter ok`) all completed with exit code 0.

2. **Fresh temporary databases (`test_auth_fresh`, `test_etudiants_fresh`, `test_matiere_fresh`, dropped after verification)**:
   - Verified full `db:migrate`, `db:migrate:status`, and seeder execution from empty databases across all three services with exit code 0 (`39` subjects and `1` teacher seeded in `test_matiere_fresh`; `3` teachers and `5` students seeded in `test_auth_fresh`).
