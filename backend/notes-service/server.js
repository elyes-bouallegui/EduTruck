require("dotenv").config();

const http = require("http");
const express = require("express");
const sequelize = require("./src/config/config");
const attachSoapServer = require("./src/soap/soapServer");

require("./src/models");

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 3005;

async function startServer() {
  try {
    // 1. Connect to PostgreSQL
    await sequelize.authenticate();
    console.log("Database connected successfully.");

    // 2. Sync tables (kept from the original server.js — do NOT remove)
    await sequelize.sync({ alter: true });
    console.log("Database tables synchronized successfully.");

    attachSoapServer(server);

    server.listen(PORT, () => {
      console.log(`Notes Service running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
