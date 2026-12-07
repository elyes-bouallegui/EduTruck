"use strict";

const path = require("path");

const E = path.resolve(__dirname, "..", "..", "backend", "etudiants-service");

require(path.join(E, "node_modules", "dotenv")).config({
  path: path.join(E, ".env"),
});

const { Client } = require(path.join(E, "node_modules", "pg"));

const databases = ["etudiants_test_db", "authentication_test_db"];

async function main() {
  const client = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: "postgres",
  });

  try {
    await client.connect();

    const result = await client.query("SELECT datname FROM pg_database");

    for (const db of databases) {
      if (result.rows.some((row) => row.datname === db)) {
        console.log("ALREADY EXISTS:", db);
      } else {
        await client.query(`CREATE DATABASE "${db}"`);
        console.log("CREATED:", db);
      }
    }
  } catch (error) {
    console.error("ERREUR:", error.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main();
