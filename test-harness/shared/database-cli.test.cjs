"use strict";

const path = require("path");

const SERVICE_ROOT = path.resolve(
  __dirname,
  "..",
  "..",
  "backend",
  "etudiants-service",
);

// Load connection credentials from the service .env.
require(path.join(SERVICE_ROOT, "node_modules", "dotenv")).config({
  path: path.join(SERVICE_ROOT, ".env"),
});

// Never inherit the real database name.
const TEST_DB = "etudiants_test_db";

if (!process.env.DB_HOST || !process.env.DB_USER || !process.env.DB_PASSWORD) {
  throw new Error("Missing PostgreSQL connection settings.");
}

const config = {
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: TEST_DB,
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  dialect: "postgres",
  logging: false,
};

if (config.database !== TEST_DB) {
  throw new Error("Unsafe database configuration.");
}

module.exports = {
  development: config,
  test: config,
  production: config,
};
