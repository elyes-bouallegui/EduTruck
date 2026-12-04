const http = require("http");
const sequelize = require("./src/config/config");
const attachSoapServer = require("./src/soap/soapServer");
require("dotenv").config();

const app = require("express")();
const server = http.createServer(app);

const PORT = process.env.PORT || 3004;

async function startServer() {
  try {
    await sequelize.authenticate();
    console.log("Database connected successfully.");

    attachSoapServer(server);

    server.listen(PORT, () => {
      console.log(`Matiere Service running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
  }
}

startServer();
