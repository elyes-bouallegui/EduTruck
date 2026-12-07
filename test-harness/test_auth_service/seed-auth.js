"use strict";

const path = require("path");

const AUTH_ROOT = path.resolve(
  __dirname,
  "..",
  "..",
  "backend",
  "authentication-service",
);

const TEST_DB = "authentication_test_db";

// Load the service environment without overriding existing variables.
const dotenv = require(path.join(AUTH_ROOT, "node_modules", "dotenv"));

dotenv.config({
  path: path.join(AUTH_ROOT, ".env"),
  override: false,
});

// Force the isolated test database BEFORE loading Sequelize.
process.env.DB_NAME = TEST_DB;

// Load Sequelize and models only after forcing DB_NAME.
const { sequelize } = require(path.join(AUTH_ROOT, "src", "config", "config"));

const U = require(path.join(AUTH_ROOT, "src", "models", "Utilisateur"));

async function main() {
  try {
    // Explicit database identity check before any destructive operation.
    const [rows] = await sequelize.query("SELECT current_database() AS db");

    const actualDB = rows[0]?.db;

    if (actualDB !== TEST_DB) {
      throw new Error(
        `SECURITY: expected ${TEST_DB}, connected to ${actualDB}`,
      );
    }

    console.log(`Verified test database: ${actualDB}`);

    await sequelize.sync();

    // Destructive operation is permitted only after verification.
    await sequelize.query(
      "TRUNCATE TABLE utilisateurs RESTART IDENTITY CASCADE",
    );

    const mk = (n, role, actif = true) =>
      U.create({
        nomUtilisateur: `${n}@t.tn`,
        email: `${n}@t.tn`,
        motDePasse: "x",
        role,
        actif,
        nom: n,
        prenom: n,
      });

    const ids = {};

    ids.admin = (await mk("admin", "admin")).idUtilisateur;
    ids.adminInactif = (await mk("admin2", "admin", false)).idUtilisateur;
    ids.etu = (await mk("etu", "etudiant")).idUtilisateur;
    ids.etu2 = (await mk("etu2", "etudiant")).idUtilisateur;
    ids.etuInactif = (await mk("etuoff", "etudiant", false)).idUtilisateur;
    ids.ens = (await mk("ens", "enseignant")).idUtilisateur;
    ids.etu3 = (await mk("etu3", "etudiant")).idUtilisateur;

    console.log(JSON.stringify(ids));
  } finally {
    await sequelize.close();
  }
}

main().catch((error) => {
  console.error("SEED ERROR:", error);
  process.exitCode = 1;
});
