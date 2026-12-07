// Test database helper.
//
// Sets up an in-memory PostgreSQL (pg-mem) that backs the real Sequelize models,
// so the actual Etudiant model, controller, and assignationGroupe logic run
// against a real SQL engine (transactions, GROUP BY, COUNT, DISTINCT all work).
//
// The only production feature pg-mem does NOT implement is pg_advisory_xact_lock.
// We register a no-op version of that function so the production SQL passes
// unchanged. In real PostgreSQL the advisory lock serializes concurrent
// assignments for the same specialty; in tests we simulate that serialization
// by running assignments sequentially (see the concurrency test for details).

const { newDb, DataType } = require("pg-mem");
const path = require("path");

let dbInstance = null;
let sequelizeInstance = null;

// Creates (or returns the cached) pg-mem-backed Sequelize instance and ensures
// the require cache is primed so that ../config/config resolves to this instance.
const getTestSequelize = () => {
  if (sequelizeInstance) return sequelizeInstance;

  dbInstance = newDb();

  // Register a no-op pg_advisory_xact_lock so the production SQL runs unchanged.
  // Signature matches PostgreSQL: pg_advisory_xact_lock(bigint) → void.
  dbInstance.public.registerFunction({
    name: "pg_advisory_xact_lock",
    args: [DataType.bigint],
    returns: DataType.void,
    implementation: () => null,
  });

  // Override the `pg` module in the require cache so Sequelize uses pg-mem.
  const fakePg = dbInstance.adapters.createPg();
  const pgPath = require.resolve("pg");
  require.cache[pgPath] = {
    id: pgPath,
    filename: pgPath,
    loaded: true,
    exports: fakePg,
  };

  // Now create the Sequelize instance (it will pick up the overridden pg).
  const { Sequelize } = require("sequelize");
  sequelizeInstance = new Sequelize("test", "test", "test", {
    dialect: "postgres",
    host: "localhost",
    logging: false,
    pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
  });

  return sequelizeInstance;
};

// Mocks the auth client so authenticateWithRole succeeds for a known jeton
// without needing a real authentication-service SOAP server.
//
// jeton → { idUtilisateur, role } mapping. Call before requiring the controller.
const mockAuthClient = (usersByJeton) => {
  const authClientPath = require.resolve(
    path.join(__dirname, "..", "..", "services", "authClient"),
  );

  const fakeAuthClient = {
    identifierUtilisateur: async (jeton) => {
      const user = usersByJeton[jeton];
      if (!user) {
        return {
          succes: false,
          message: "Jeton invalide.",
          code: "NON_AUTORISE",
        };
      }
      return {
        idUtilisateur: String(user.idUtilisateur),
        role: user.role,
        actif: user.actif !== false,
        succes: true,
        message: "OK",
        code: "OK",
      };
    },
    verifierEtudiant: async (jeton, idUtilisateur) => {
      const user = usersByJeton[jeton];
      if (!user) {
        return {
          succes: false,
          message: "Non autorisé.",
          code: "NON_AUTORISE",
        };
      }
      const target = Object.values(usersByJeton).find(
        (u) => String(u.idUtilisateur) === String(idUtilisateur),
      );
      if (!target || target.role !== "etudiant") {
        return {
          succes: false,
          message: "Étudiant introuvable.",
          code: "INTROUVABLE",
        };
      }
      if (target.actif === false) {
        return {
          succes: false,
          message: "Compte désactivé.",
          code: "INACTIF",
        };
      }
      return { succes: true, message: "OK", code: "OK" };
    },
  };

  require.cache[authClientPath] = {
    id: authClientPath,
    filename: authClientPath,
    loaded: true,
    exports: fakeAuthClient,
  };
};

// Override ../config/config to export the pg-mem Sequelize instance.
// Must be called BEFORE the Etudiant model (or any controller) is required.
const primeConfigCache = () => {
  const seq = getTestSequelize();
  const configPath = require.resolve(
    path.join(__dirname, "..", "..", "config", "config"),
  );
  require.cache[configPath] = {
    id: configPath,
    filename: configPath,
    loaded: true,
    exports: seq,
  };
  return seq;
};

// Creates the etudiants table via raw SQL instead of sync().
// pg-mem has a bug in its pg_type/pg_enum catalog emulation that breaks
// Sequelize's ENUM handling during sync(). Using VARCHAR + CHECK constraint
// for statutAcademique avoids the issue while preserving the same validation
// at the DB level. The Sequelize model's ENUM type maps to the VARCHAR column
// transparently (it validates allowed values at the application layer).
const createTable = async (seq) => {
  await seq.query(`
    DROP TABLE IF EXISTS "etudiants" CASCADE;
    CREATE TABLE "etudiants" (
      "idUtilisateur" INTEGER PRIMARY KEY,
      "numeroEtudiant" VARCHAR(30) UNIQUE,
      "niveau" VARCHAR(10),
      "dateNaissance" VARCHAR(10),
      "filiere" VARCHAR(50),
      "specialite" VARCHAR(100),
      "actif" BOOLEAN NOT NULL DEFAULT true,
      "etablissement" VARCHAR(100),
      "cin" VARCHAR(8),
      "anneeUniversitaire" VARCHAR(9),
      "groupe" VARCHAR(10),
      "statutAcademique" VARCHAR(20) NOT NULL DEFAULT 'NON_RENSEIGNE'
        CHECK ("statutAcademique" IN ('NON_RENSEIGNE','EN_ATTENTE','APPROUVE','REFUSE')),
      "motifRefus" TEXT,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
};

// Full setup: prime caches, mock auth, create schema. Returns the Sequelize
// instance so tests can truncate tables between cases.
const setupTestDb = async (usersByJeton = {}) => {
  const seq = primeConfigCache();
  mockAuthClient(usersByJeton);

  // Require the model (it will use the overridden config).
  const { Etudiant } = require("../../models");

  // Create the table via raw SQL (avoids pg-mem's ENUM catalog bug).
  await createTable(seq);

  return { sequelize: seq, Etudiant };
};

module.exports = {
  getTestSequelize,
  mockAuthClient,
  primeConfigCache,
  setupTestDb,
};
