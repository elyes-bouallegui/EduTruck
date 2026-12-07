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

// Load the authentication service environment.
const dotenv = require(path.join(AUTH_ROOT, "node_modules", "dotenv"));

dotenv.config({
  path: path.join(AUTH_ROOT, ".env"),
  override: false,
});

// Force the isolated test database BEFORE loading Sequelize.
process.env.DB_NAME = TEST_DB;

// Load dependencies from the authentication service.
const bcrypt = require(path.join(AUTH_ROOT, "node_modules", "bcrypt"));

const { sequelize, connectDB } = require(
  path.join(AUTH_ROOT, "src", "config", "config"),
);

const Utilisateur = require(
  path.join(AUTH_ROOT, "src", "models", "Utilisateur"),
);

const TEST_USER = {
  nomUtilisateur: "test-reset",
  email: "test-reset@edutruck.tn",
  motDePasse: "TestReset123456",
};

async function main() {
  try {
    await connectDB();

    // Verify the actual database before any synchronization or write.
    const [rows] = await sequelize.query("SELECT current_database() AS db");

    const actualDB = rows[0]?.db;

    if (actualDB !== TEST_DB) {
      throw new Error(
        `SECURITY: expected ${TEST_DB}, connected to ${actualDB}`,
      );
    }

    console.log(`Verified test database: ${actualDB}`);

    await sequelize.sync();

    const existing = await Utilisateur.findOne({
      where: { email: TEST_USER.email },
    });

    if (existing) {
      console.log("Test account already exists:");
      console.log("  idUtilisateur:", existing.idUtilisateur);
      console.log("  email:", existing.email);
      console.log("  role:", existing.role);
      console.log("  actif:", existing.actif);
      return;
    }

    const user = await Utilisateur.create({
      nomUtilisateur: TEST_USER.nomUtilisateur,
      email: TEST_USER.email,
      motDePasse: await bcrypt.hash(TEST_USER.motDePasse, 10),
      role: "etudiant",
      actif: true,
      doitChangerMotDePasse: false,
    });

    console.log("Test account created:");
    console.log("  idUtilisateur:", user.idUtilisateur);
    console.log("  email:", user.email);
    console.log("  role:", user.role);
    console.log("  actif:", user.actif);
    console.log("Dedicated account for password-reset tests.");
  } finally {
    await sequelize.close();
  }
}

main().catch((err) => {
  console.error("SEED ERROR:", err);
  process.exitCode = 1;
});
