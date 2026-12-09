const http = require("http");
const express = require("express");
const { sequelize, connectDB } = require("./src/config/config");
const attachSoapServer = require("./src/soap/soapServer");

// Modèles — require() pour que sequelize.sync() crée les tables correspondantes.
// Aucune donnée existante n'est touchée : sync() sans { force } / { alter }
// crée uniquement les tables MANQUANTES.
require("./src/models/Utilisateur");
require("./src/models/PasswordReset");
require("./src/models/ListePrivee");

const app = express();

async function startServer() {
  try {
    await connectDB();
    await sequelize.sync();

    const server = http.createServer(app);

    attachSoapServer(server);

    const PORT = process.env.PORT || 3002;

    server.listen(PORT, () => {
      console.log(`Authentication Service running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start Authentication Service:", error);
    process.exitCode = 1;
  }
}

startServer();
