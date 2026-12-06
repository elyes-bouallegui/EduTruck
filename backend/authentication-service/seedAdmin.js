require("dotenv").config();
const bcrypt = require("bcrypt");
const { sequelize, connectDB } = require("./src/config/config");
const Utilisateur = require("./src/models/Utilisateur");

(async () => {
  try {
    await connectDB();
    await sequelize.sync();

    // Drop the old admin(s)
    const removed = await Utilisateur.destroy({ where: { role: "admin" } });
    console.log(`Old admin(s) deleted: ${removed}`);

    // Create the new one
    await Utilisateur.create({
      nomUtilisateur: "admin",
      email: "admin@edutruck.local",
      motDePasse: await bcrypt.hash("Admin123456", 10),
      role: "admin",
      actif: true,
      doitChangerMotDePasse: false,
    });

    console.log("New admin created: admin@edutruck.local");
    process.exit(0);
  } catch (err) {
    console.error("Seed failed:", err);
    process.exit(1);
  }
})();
