const soap = require("soap");
const fs = require("fs");
const path = require("path");

const matiereController = require("../controllers/matiereController");

const wsdlPath = path.join(__dirname, "matiere.wsdl");
const wsdlXml = fs
  .readFileSync(wsdlPath, "utf8")
  .replace(/^\uFEFF/, "")
  .trimStart();

const services = {
  MatiereService: {
    MatiereServicePort: {
      CreateMatiere: async (args) => {
        return await matiereController.createMatiere(args);
      },
      GetMatieres: async (args) => {
        return await matiereController.getMatieres(args);
      },
      AssignEnseignantToMatiere: async (args) => {
        return await matiereController.assignEnseignantToMatiere(args);
      },
      UpdateMatiere: async (args) => {
        return await matiereController.updateMatiere(args);
      },
      DeleteMatiere: async (args) => {
        return await matiereController.deleteMatiere(args);
      },
      GetEnseignantsByMatiere: async (args) => {
        return await matiereController.getEnseignantsByMatiere(args);
      },
      GetMatieresByEnseignant: async (args) => {
        return await matiereController.getMatieresByEnseignant(args);
      },
      UnassignEnseignantFromMatiere: async (args) => {
        return await matiereController.removeEnseignantFromMatiere(args);
      },
      SetEnseignantSpecialites: async (args) => {
        return await matiereController.setEnseignantSpecialites(args);
      },
      GetEnseignantSpecialites: async (args) => {
        return await matiereController.getEnseignantSpecialites(args);
      },
    },
  },
};

const attachSoapServer = (server) => {
  soap.listen(server, "/soap/matiere", services, wsdlXml);

  console.log("SOAP endpoint configured at /soap/matiere");
};

module.exports = attachSoapServer;
