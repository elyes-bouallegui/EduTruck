require("dotenv").config();

const http = require("http");
const express = require("express");
const sequelize = require("./src/config/config");
const attachSoapServer = require("./src/soap/soapServer");

const app = express();

const PORT = process.env.PORT || 3006;

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    service: "etudiants-service",
    message: "Service is running",
  });
});

async function startServer() {
  try {
    await sequelize.authenticate();
    console.log("Database connected successfully");

    // Le schéma est géré par migration (npm run db:migrate), jamais par sync().
    const tables = await sequelize.getQueryInterface().showAllTables();
    if (!tables.includes("etudiants")) {
      throw new Error(
        'Table "etudiants" introuvable. Exécutez les migrations : npm run db:migrate',
      );
    }

    const server = http.createServer(app);

    attachSoapServer(server);

    server.listen(PORT, () => {
      console.log(`Etudiants Service running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start Etudiants Service:", error.message);
    process.exit(1);
  }
}

startServer();
