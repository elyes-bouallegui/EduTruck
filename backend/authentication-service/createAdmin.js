require("dotenv").config();
const bcrypt = require("bcrypt");
const { sequelize, connectDB } = require("./src/config/config");
const Utilisateur = require("./src/models/Utilisateur");

const ADMIN = {
  nomUtilisateur: "Admin",
  email: "admin@exemple.tn",
  motDePasse: "Admin@123",
};

(async () => {
  try {
    await connectDB();
    await sequelize.sync();

    const existant = await Utilisateur.findOne({ where: { email: ADMIN.email } });
    if (existant) {
      console.log("Cet admin existe déjà (id:", existant.idUtilisateur + ")");
      process.exit(0);
    }

    const admin = await Utilisateur.create({
      nomUtilisateur: ADMIN.nomUtilisateur,
      email: ADMIN.email,
      motDePasse: await bcrypt.hash(ADMIN.motDePasse, 10),
      role: "admin",
      actif: true,
      doitChangerMotDePasse: false,
    });

    console.log("Admin créé :", admin.idUtilisateur, admin.email, admin.role);
    process.exit(0);
  } catch (err) {
    console.error("Échec :", err);
    process.exit(1);
  }
})();