# EduTruck — Standalone Database Package (Strict Second Audit)

A completely standalone, reproducible database package for the four EduTruck
microservices. It rebuilds, from scratch and based on the **current database
structure**, the migrations and seeders for each of the four PostgreSQL
databases — without reusing, copying, repairing or modifying any existing
migration or seeder file in the project.

---

## 1. Folder structure

```
Database/
│
├── README.md                     ← this file
│
├── authentication_service/        → database: authentication_db
│   ├── .env.example
│   ├── .sequelizerc
│   ├── package.json
│   ├── src/
│   │   └── config/
│   │       └── database-cli.js
│   ├── migrations/
│   │   ├── 20260101000000-create-utilisateurs.js
│   │   └── 20260101000001-create-password-resets.js
│   └── seeders/
│       ├── 20260101000000-seed-users.js
│       └── data/
│           └── utilisateurs.json   ← 12 actual user records from SQL output (IDs 1, 17-27)
│
├── etudiants_db/                  → database: student_db  (folder ≠ database name)
│   ├── .env.example
│   ├── .sequelizerc
│   ├── package.json
│   ├── src/
│   │   └── config/
│   │       └── database-cli.js
│   ├── migrations/
│   │   └── 20260101000000-create-etudiants.js
│   └── seeders/
│       └── 20260101000000-seed-etudiants.js   ← inserts ZERO records (table left empty)
│
├── matieres_db/                   → database: matiere_db
│   ├── .env.example
│   ├── .sequelizerc
│   ├── package.json
│   ├── src/
│   │   └── config/
│   │       └── database-cli.js
│   ├── migrations/
│   │   ├── 20260101000000-create-matieres.js
│   │   ├── 20260101000001-create-enseignant-matieres.js
│   │   └── 20260101000002-create-enseignant-specialites.js
│   └── seeders/
│       ├── 20260101000000-seed-matieres.js
│       ├── 20260101000001-seed-enseignant-specialites.js
│       └── 20260101000002-seed-enseignant-matieres.js
│
└── notes_db/                      → database: notes_db
    ├── .env.example
    ├── .sequelizerc
    ├── package.json
    ├── src/
    │   └── config/
    │       └── database-cli.js
    ├── migrations/
    │   ├── 20260101000000-create-evaluations.js
    │   └── 20260101000001-create-notes.js
    └── seeders/
        ├── 20260101000000-seed-evaluations.js   ← exactly 1 evaluation (actual data)
        └── 20260101000001-seed-notes.js         ← exactly 3 notes (actual data)
```

---

## 2. Database associated with each service

| Service folder          | PostgreSQL database name | Tables                                              |
|--------------------------|--------------------------|-----------------------------------------------------|
| `authentication_service` | `authentication_db`     | `utilisateurs`, `password_resets`                   |
| `etudiants_db`           | `student_db`             | `etudiants`                                         |
| `matieres_db`            | `matiere_db`             | `matieres`, `enseignant_matieres`, `enseignant_specialites` |
| `notes_db`               | `notes_db`               | `evaluations`, `notes`                              |

### Database name verification (strict audit)

The database names above come from the task's microservice architecture
mapping (§4), which is the **primary reference**:

- `authentication_service → authentication_db` — confirmed by the user's audit.
  The project's `.env.example` on the news branch says `DB_NAME=edutruck`,
  but that value is **stale** and does NOT reflect the actual database.
  The task snapshot (§3.A header: "authentication_db") and the user's audit
  both confirm `authentication_db`.

- `etudiants_db → student_db` — from the task's §4 mapping and §3.B header
  ("student_db"). The folder is `etudiants_db` (per the required structure);
  the actual PostgreSQL database is `student_db`. The project's
  `.env.example` says `DB_NAME=etudiants_db` — also stale.

- `matieres_db → matiere_db` — from the task's §4 mapping and the project's
  `database-cli.js` (`database: "matiere_db"`). Both agree.

- `notes_db → notes_db` — from the task's §4 mapping. The folder and database
  name are the same.

If your live installation uses different database names, change the
`DB_NAME` line in each `.env` file — the migrations and seeders do not
hardcode database names.

---

## 3. Prerequisites

- PostgreSQL 13+ running on `localhost:5432` (or any reachable host)
- A PostgreSQL user with `CREATE DATABASE` / `CREATE TABLE` privileges
- Node.js 18+ and npm
- Windows PowerShell (commands below are PowerShell-specific)

Default credentials used throughout this README:

```
Username: postgres
Password: User@123
Host:     localhost
Port:     5432
```

---

## 4. Create the four PostgreSQL databases

```powershell
$env:PGPASSWORD = "User@123"

psql -h localhost -p 5432 -U postgres -c "CREATE DATABASE authentication_db;"
psql -h localhost -p 5432 -U postgres -c "CREATE DATABASE student_db;"
psql -h localhost -p 5432 -U postgres -c "CREATE DATABASE matiere_db;"
psql -h localhost -p 5432 -U postgres -c "CREATE DATABASE notes_db;"

Remove-Item Env:PGPASSWORD
```

If a database already exists, skip the corresponding `CREATE DATABASE` line.

---

## 5. Install dependencies (once per service)

```powershell
cd C:\Users\LITE\Desktop\version\Database\authentication_service
npm install

cd C:\Users\LITE\Desktop\version\Database\etudiants_db
npm install

cd C:\Users\LITE\Desktop\version\Database\matieres_db
npm install

cd C:\Users\LITE\Desktop\version\Database\notes_db
npm install
```

> The `authentication_service` package also installs `bcrypt` so the seeder
> can hash the default password `User@123` when no existing hash is provided.

---

## 6. Configure `.env` for each service

```powershell
cd C:\Users\LITE\Desktop\version\Database\authentication_service
Copy-Item .env.example .env

cd C:\Users\LITE\Desktop\version\Database\etudiants_db
Copy-Item .env.example .env

cd C:\Users\LITE\Desktop\version\Database\matieres_db
Copy-Item .env.example .env

cd C:\Users\LITE\Desktop\version\Database\notes_db
Copy-Item .env.example .env
```

The default `.env` files match the credentials from §3 and the database
names from §2. They are git-ignored by convention — never commit `.env`.

---

## 7. Execute migrations independently

```powershell
# authentication_service (authentication_db)
cd C:\Users\LITE\Desktop\version\Database\authentication_service
npx sequelize-cli db:migrate
npx sequelize-cli db:migrate:status

# etudiants_db (database: student_db)
cd C:\Users\LITE\Desktop\version\Database\etudiants_db
npx sequelize-cli db:migrate
npx sequelize-cli db:migrate:status

# matieres_db (database: matiere_db)
cd C:\Users\LITE\Desktop\version\Database\matieres_db
npx sequelize-cli db:migrate
npx sequelize-cli db:migrate:status

# notes_db
cd C:\Users\LITE\Desktop\version\Database\notes_db
npx sequelize-cli db:migrate
npx sequelize-cli db:migrate:status
```

---

## 8. Execute seeders independently

### 8.1 Authentication — 12 actual users (IDs 1, 17-27)

The live `authentication_db.utilisateurs` table contains **12 actual user
records** with IDs 1, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27.

The shipped data file (`seeders/data/utilisateurs.json`) contains 12 records
with these IDs. The seeder **executes immediately** with this data — no
placeholders need to be removed first.

**All 12 records are populated with the actual SQL output values** —
no placeholders, no invented values. The confirmed role distribution is:
- 1 admin (ID 1, `admin@edutruck.local`)
- 4 enseignants (IDs 18, 19, 20, 21)
- 7 etudiants (IDs 17, 22, 23, 24, 25, 26, 27)

All timestamps (`dateCreation`, `dateModification`) are preserved exactly.
NULL values for `nom`, `prenom`, `departement`, `telephone`, `photoProfil`
are preserved as NULL where the SQL output had NULL.

**Password policy (automatic — you do NOT set passwords in the data file)**:
- The **admin** record (ID 1, `admin@edutruck.local`) gets the password
  `Admin@123456`, hashed with bcrypt (salt rounds = 10).
- All **11 other** records (IDs 17-27) get the password `User@123`, hashed
  with bcrypt (salt rounds = 10).
- Passwords are NEVER stored as plaintext.

**Step 1**: Run the seeder:

```powershell
cd C:\Users\LITE\Desktop\version\Database\authentication_service
npx sequelize-cli db:seed:all
```

The seeder validates BEFORE any insert:
1. The data file MUST contain exactly 12 records.
2. Exactly ONE record MUST have `role = "admin"`.
3. The admin record MUST have `email = "admin@edutruck.local"`.
4. Every record MUST have non-empty `nomUtilisateur`, `email`, and `role`.
5. Every record's `role` MUST be one of `admin`, `etudiant`, `enseignant`.
6. The 11 non-admin records MUST NOT have `role = "admin"`.

If any validation fails, the seeder throws with a clear message and
inserts ZERO records.

After seeding, the seeder runs a **post-insert validation**:
- Exactly 12 utilisateurs rows.
- Exactly 1 admin row.
- The admin's `motDePasse` verifies against `Admin@123456`.
- The 11 non-admin `motDePasse` values verify against `User@123`.

### 8.2 Other services

```powershell
# etudiants_db — inserts ZERO records (table left empty, matching production)
cd C:\Users\LITE\Desktop\version\Database\etudiants_db
npx sequelize-cli db:seed:all

# matieres_db — seeds 39 matieres + 12 assignments + 3 specialites (demo data)
cd C:\Users\LITE\Desktop\version\Database\matieres_db
npx sequelize-cli db:seed:all

# notes_db — seeds exactly 1 evaluation + 3 notes (actual data)
cd C:\Users\LITE\Desktop\version\Database\notes_db
npx sequelize-cli db:seed:all
```

All seeders are **idempotent**: re-running them is a safe no-op on
already-seeded rows.

---

## 9. Correct execution order

```
1. authentication_service  → seed (data file already has 12 actual records)
                             (produces 12 utilisateurs with preserved IDs)
2. etudiants_db            → seeds ZERO records (table left empty)
3. matieres_db             → seeds 39 matieres + assignments (demo data)
4. notes_db                → seeds 1 evaluation (matiereId=1, enseignantId=18)
                             + 3 notes (etudiantId=10, 11, 12)
```

### Recommended one-shot sequence

```powershell
cd C:\Users\LITE\Desktop\version\Database

# 1. authentication_service (authentication_db)
cd authentication_service; npx sequelize-cli db:migrate; npx sequelize-cli db:seed:all; cd ..

# 2. etudiants_db (student_db) — seeds 0 records
cd etudiants_db; npx sequelize-cli db:migrate; npx sequelize-cli db:seed:all; cd ..

# 3. matieres_db (matiere_db)
cd matieres_db; npx sequelize-cli db:migrate; npx sequelize-cli db:seed:all; cd ..

# 4. notes_db
cd notes_db; npx sequelize-cli db:migrate; npx sequelize-cli db:seed:all; cd ..
```

---

## 10. Seeded passwords

The seeder assigns passwords **automatically based on role** — you do NOT
set passwords in the data file.

| Record | Role | Password | bcrypt salt rounds |
|---|---|---|---|
| #1 (admin) | `admin` | `Admin@123456` | 10 |
| #2..#12 | `etudiant` or `enseignant` | `User@123` | 10 |

Passwords are NEVER stored as plaintext. The seeder hashes them with bcrypt
(salt rounds = 10) using the same configuration as the authentication service
runtime.

After seeding, users can log in with:
- Admin: `admin@edutruck.local` / `Admin@123456`
- All other 11 users: `<their email>` / `User@123`

The `password_resets` table is intentionally seeded **empty** (no stale
reset tokens).

---

## 11. Verify the resulting tables

```powershell
$env:PGPASSWORD = "User@123"

# authentication_service — authentication_db
psql -h localhost -U postgres -d authentication_db `
  -c "\dt" `
  -c "\d utilisateurs" `
  -c "\d password_resets" `
  -c "SELECT \"idUtilisateur\", \"nomUtilisateur\", email, role, actif FROM utilisateurs ORDER BY \"idUtilisateur\";"

# etudiants_db — student_db
psql -h localhost -U postgres -d student_db `
  -c "\dt" `
  -c "\d etudiants" `
  -c "SELECT COUNT(*) AS nb_etudiants FROM etudiants;"

# matiere_db
psql -h localhost -U postgres -d matiere_db `
  -c "\dt" `
  -c "SELECT COUNT(*) AS nb_matieres FROM matieres;" `
  -c "SELECT \"enseignantId\", \"matiereId\", \"isResponsable\", \"isTP\", \"isCoEnseignant\" FROM enseignant_matieres ORDER BY id;" `
  -c "SELECT \"enseignantId\", specialite FROM enseignant_specialites ORDER BY id;"

# notes_db
psql -h localhost -U postgres -d notes_db `
  -c "\dt" `
  -c "SELECT id, titre, \"typeEvaluation\", \"matiereId\", \"enseignantId\", niveau, filiere, specialite, groupe FROM evaluations ORDER BY id;" `
  -c "SELECT id, \"evaluationId\", \"etudiantId\", valeur, commentaire FROM notes ORDER BY id;"

Remove-Item Env:PGPASSWORD
```

### Expected notes_db data (exact)

**evaluations** (1 row):

| id | matiereId | enseignantId | titre | typeEvaluation | bareme | coefficient | dateEvaluation | semestre | anneeUniversitaire | niveau | filiere | specialite | groupe |
|----|-----------|--------------|-------|----------------|--------|-------------|----------------|----------|---------------------|--------|---------|-----------|--------|
| 1  | 1         | 18           | DS Algorithmique | DS | 20 | 2 | 2026-12-10 | 1 | 2026-2027 | NULL | NULL | NULL | NULL |

**notes** (3 rows):

| id | evaluationId | etudiantId | valeur | commentaire |
|----|--------------|------------|--------|-------------|
| 1  | 1            | 10         | 15     | Très bon travail |
| 2  | 1            | 11         | 18     | NULL |
| 3  | 1            | 12         | NULL   | NULL |

---

## 12. Reset a development database safely

### 12.1 Soft reset — keep the database, undo migrations

```powershell
cd C:\Users\LITE\Desktop\version\Database\<service_folder>
npx sequelize-cli db:seed:undo:all
npx sequelize-cli db:migrate:undo:all
```

### 12.2 Hard reset — drop and recreate the database

```powershell
$env:PGPASSWORD = "User@123"

psql -h localhost -U postgres -c "DROP DATABASE IF EXISTS authentication_db;"
psql -h localhost -U postgres -c "DROP DATABASE IF EXISTS student_db;"
psql -h localhost -U postgres -c "DROP DATABASE IF EXISTS matiere_db;"
psql -h localhost -U postgres -c "DROP DATABASE IF EXISTS notes_db;"

psql -h localhost -U postgres -c "CREATE DATABASE authentication_db;"
psql -h localhost -U postgres -c "CREATE DATABASE student_db;"
psql -h localhost -U postgres -c "CREATE DATABASE matiere_db;"
psql -h localhost -U postgres -c "CREATE DATABASE notes_db;"

Remove-Item Env:PGPASSWORD
```

Then re-run migrations and seeders as in §7–§9.

> **Never** run these drop commands against your real production database.

---

## 13. Constraints, indexes and foreign keys created

### `authentication_db` (authentication_service)

- `utilisateurs`
  - PK: `idUtilisateur`
  - UNIQUE: `nomUtilisateur`, `email`, `telephone` (nullable UNIQUE — allows multiple NULLs, standard PostgreSQL behavior)
  - ENUM: `role` ∈ (`admin`, `etudiant`, `enseignant`) default `etudiant`
  - NOT NULL defaults: `actif` = true, `doitChangerMotDePasse` = false
  - Timestamps: `dateCreation`, `dateModification`

- `password_resets`
  - PK: `idReset`
  - FK: `idUtilisateur` → `utilisateurs(idUtilisateur)` ON DELETE/UPDATE CASCADE
  - UNIQUE: `jetonHash`
  - NOT NULL defaults: `utilise` = false
  - Timestamps: `dateCreation`, `dateModification`

### `student_db` (etudiants_db)

- `etudiants`
  - PK: `idUtilisateur` (NO auto-increment — supplied by the auth service)
  - UNIQUE: `numeroEtudiant` (nullable UNIQUE — allows multiple NULLs)
  - ENUM: `statutAcademique` ∈ (`NON_RENSEIGNE`, `EN_ATTENTE`, `APPROUVE`, `REFUSE`) default `NON_RENSEIGNE`
  - NOT NULL default: `actif` = true
  - Composite index: `etudiants_groupe_assignment_idx` on `(niveau, filiere, specialite, actif, groupe)`
  - Timestamps: `createdAt`, `updatedAt`
  - NO foreign keys (cross-database identity link)

### `matiere_db`

- `matieres`
  - PK: `id` (auto)
  - UNIQUE composite: `(nom_matiere, niveau, filiere, specialite)` (index `matieres_nom_matiere_niveau_filiere_specialite_key`)
  - NOT NULL defaults: `niveau` = `1`, `filiere` = `SI`, `specialite` = `Génie Logiciel et Systèmes d'Information (GLSI)`
  - Timestamps: `createdAt`, `updatedAt`

- `enseignant_matieres`
  - PK: `id` (auto)
  - FK: `matiereId` → `matieres(id)` (same database)
  - UNIQUE: `(enseignantId, matiereId)` (index `uq_enseignant_matiere`)
  - NOT NULL defaults: `isResponsable`, `isTP`, `isCoEnseignant` = false
  - Timestamp: `createdAt` only (no `updatedAt`)
  - `enseignantId` is NOT a foreign key (cross-database)

- `enseignant_specialites`
  - PK: `id` (auto)
  - UNIQUE: `(enseignantId, specialite)` (index `enseignant_specialites_enseignantId_specialite_key`)
  - NO timestamps
  - `enseignantId` is NOT a foreign key (cross-database)

### `notes_db`

- `evaluations`
  - PK: `id` (auto)
  - ENUM: `typeEvaluation` ∈ (`DS`, `EXAMEN`, `TP`, `ORAL`)
  - NOT NULL: `matiereId`, `enseignantId`, `titre`, `bareme`, `coefficient`, `dateEvaluation`, `semestre`, `anneeUniversitaire`
  - Nullable academic targeting: `niveau`, `filiere`, `specialite`, `groupe`
  - Timestamps: `createdAt`, `updatedAt`
  - `matiereId` and `enseignantId` are NOT foreign keys (cross-database)

- `notes`
  - PK: `id` (auto)
  - FK: `evaluationId` → `evaluations(id)` (same database)
  - UNIQUE: `(evaluationId, etudiantId)` (index `notes_evaluationId_etudiantId_key`)
  - Nullable: `valeur` (default NULL), `commentaire`
  - Timestamps: `createdAt`, `updatedAt`
  - `etudiantId` is NOT a foreign key (cross-database)

### Cross-database foreign keys — NONE

| Column                                | Logical reference     | Why no FK                |
|---------------------------------------|-----------------------|--------------------------|
| `etudiants.idUtilisateur`             | auth `utilisateurs`   | cross-database           |
| `enseignant_matieres.enseignantId`    | auth `utilisateurs`   | cross-database           |
| `enseignant_specialites.enseignantId` | auth `utilisateurs`   | cross-database           |
| `evaluations.matiereId`               | matiere `matieres`    | cross-database           |
| `evaluations.enseignantId`            | auth `utilisateurs`   | cross-database           |
| `notes.etudiantId`                    | etudiants `etudiants` | cross-database           |

---

## 14. Seeder data summary

| DB | Table | Seeded rows | Source |
|---|---|---|---|
| `authentication_db` | `utilisateurs` | **12** (IDs 1, 17-27) | `seeders/data/utilisateurs.json` — 12 actual records from SQL output. 1 admin (ID 1), 4 enseignants (IDs 18-21), 7 etudiants (IDs 17, 22-27). Passwords: admin → `Admin@123456`, others → `User@123` (bcrypt salt rounds = 10). |
| `authentication_db` | `password_resets` | **0** | Intentionally empty (no stale tokens) |
| `student_db` | `etudiants` | **0** | Intentionally empty (matches production state) |
| `matiere_db` | `matieres` | **39** | Demo data matching `matiere_service/seeders/seedData.js` |
| `matiere_db` | `enseignant_matieres` | **12** | Demo data (enseignantId 2, 3, 4 — see §15) |
| `matiere_db` | `enseignant_specialites` | **3** | Demo data (enseignantId 2, 3, 4 — see §15) |
| `notes_db` | `evaluations` | **1** | Actual data: id=1, matiereId=1, enseignantId=18, titre='DS Algorithmique', type='DS', bareme=20, coefficient=2, date=2026-12-10, semestre=1, annee=2026-2027, all academic fields NULL |
| `notes_db` | `notes` | **3** | Actual data: id=1 (etudiantId=10, valeur=15, commentaire='Très bon travail'), id=2 (etudiantId=11, valeur=18, commentaire=NULL), id=3 (etudiantId=12, valeur=NULL, commentaire=NULL) |

---

## 15. Assumptions, remaining demo data, and limitations

### Remaining demo data (clearly labeled)

1. **matieres_db `enseignant_matieres` and `enseignant_specialites`** — these seeders reference `enseignantId` 2, 3, 4 (demo values). The actual notes_db evaluation references `enseignantId=18`. Update these seeders to match your actual auth IDs.

2. **matieres_db `matieres`** — 39 subjects matching the project's `seeders/seedData.js`.

### What is NOT demo data (actual data from the user's snapshot)

1. **notes_db `evaluations`** — the single evaluation (id=1) is the exact record from the actual database.

2. **notes_db `notes`** — the 3 notes are the exact records from the actual database.

### What is NOT invented (by design)

1. **authentication_db `utilisateurs`** — the seeder inserts the 12 actual user records from `seeders/data/utilisateurs.json` (populated from the user's SQL output). No demo accounts are invented.

2. **student_db `etudiants`** — the seeder inserts ZERO records, matching the actual production state.

### Limitations

- **No real PostgreSQL tests were executed** — no PostgreSQL server was available. Validation was performed against `pg-mem`.

- **The 12 actual user records** for `authentication_db.utilisateurs`: All 12 records (IDs 1, 17-27) are populated with the actual values from the user's SQL output. Passwords: admin → `Admin@123456`, others → `User@123` (bcrypt salt rounds = 10). No plaintext passwords are stored.

- The legacy `classe` column has been removed from `etudiants` and `evaluations`.

- The academic key is `niveau + filiere + specialite + groupe`.
