require("dotenv").config();
const bcrypt = require("bcrypt");
const { sequelize, connectDB } = require("../src/config/config");
const Utilisateur = require("../src/models/Utilisateur");

// ============================================================
// Crée un compte de test DÉDIÉ pour la fonctionnalité "Mot de passe oublié".
// N'AFFECTE AUCUN COMPTE EXISTANT. Idempotent (ne crée rien si déjà existant).
// Ne supprime jamais, ne réinitialise jamais, ne modifie aucun rôle.
// ============================================================

const TEST_USER = {
  nomUtilisateur: "test-reset",
  email: "test-reset@edutruck.tn",
  motDePasse: "TestReset123456",
};

(async () => {
  try {
    await connectDB();
    await sequelize.sync();

    const existing = await Utilisateur.findOne({
      where: { email: TEST_USER.email },
    });

    if (existing) {
      console.log("Compte de test déjà existant :");
      console.log("  idUtilisateur :", existing.idUtilisateur);
      console.log("  email         :", existing.email);
      console.log("  role          :", existing.role);
      console.log("  actif         :", existing.actif);
      console.log(
        "  mot de passe  : TestReset123456 (sauf si une réinitialisation a eu lieu)",
      );
      process.exit(0);
    }

    const user = await Utilisateur.create({
      nomUtilisateur: TEST_USER.nomUtilisateur,
      email: TEST_USER.email,
      motDePasse: await bcrypt.hash(TEST_USER.motDePasse, 10),
      role: "etudiant",
      actif: true,
      doitChangerMotDePasse: false,
    });

    console.log("Compte de test créé :");
    console.log("  idUtilisateur :", user.idUtilisateur);
    console.log("  email         :", user.email);
    console.log("  mot de passe  :", TEST_USER.motDePasse);
    console.log("  role          :", user.role);
    console.log("
⚠️  Ce compte est dédié aux tests de réinitialisation.");
    console.log("    Ne l'utilisez pas pour des données réelles.");
    process.exit(0);
  } catch (err) {
    console.error("Échec du seed test-reset :", err.message);
    process.exit(1);
  }
})();
