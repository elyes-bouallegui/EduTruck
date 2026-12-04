require("dotenv").config();

const http = require("http");
const sequelize = require("./src/config/config");
const attachSoapServer = require("./src/soap/soapServer");

const app = require("express")();
const server = http.createServer(app);

const PORT = process.env.PORT || 3004;

// Tables that must exist before the service accepts SOAP requests.
const REQUIRED_TABLES = [
  "matieres",
  "enseignant_matieres",
  "enseignant_specialites",
];

async function startServer() {
  try {
    await sequelize.authenticate();
    console.log("Database connected successfully.");

    // Fail fast if migrations have not been run.
    const tables = await sequelize.getQueryInterface().showAllTables();
    const missing = REQUIRED_TABLES.filter((t) => !tables.includes(t));
    if (missing.length > 0) {
      throw new Error(
        `Missing table(s): ${missing.join(", ")}. Run migrations first.`,
      );
    }

    attachSoapServer(server);

    server.listen(PORT, () => {
      console.log(`Matiere Service running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
