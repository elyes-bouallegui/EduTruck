"use strict";

// Sequelize CLI configuration for the authentication_service database.
// All credentials come from .env — nothing is hardcoded.
require("dotenv").config();

const base = {
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 5432,
  dialect: "postgres",
  logging: false,
};

module.exports = {
  development: base,
  test: base,
  production: base,
};
