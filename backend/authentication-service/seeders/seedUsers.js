require("dotenv").config();

const bcrypt = require("bcrypt");
const { sequelize } = require("../src/config/config");
const Utilisateur = require("../src/models/Utilisateur");

const PASSWORD = "User@123";
const SALT_ROUNDS = 10;

const teachers = [
  {
    nomUtilisateur: "enseignant1",
    nom: "Ben Ali",
    prenom: "Ahmed",
    email: "enseignant1@edutruck.local",
    departement: "TIC",
  },
  {
    nomUtilisateur: "enseignant2",
    nom: "Trabelsi",
    prenom: "Mohamed",
    email: "enseignant2@edutruck.local",
    departement: "Informatique",
  },
  {
    nomUtilisateur: "enseignant3",
    nom: "Mansouri",
    prenom: "Youssef",
    email: "enseignant3@edutruck.local",
    departement: "TIC",
  },
];

const students = [
  {
    nomUtilisateur: "etudiant1",
    nom: "Student",
    prenom: "One",
    email: "etudiant1@edutruck.local",
    classe: "Classe-Test",
  },
  {
    nomUtilisateur: "etudiant2",
    nom: "Student",
    prenom: "Two",
    email: "etudiant2@edutruck.local",
    classe: "Classe-Test",
  },
  {
    nomUtilisateur: "etudiant3",
    nom: "Student",
    prenom: "Three",
    email: "etudiant3@edutruck.local",
    classe: "Classe-Test",
  },
  {
    nomUtilisateur: "etudiant4",
    nom: "Student",
    prenom: "Four",
    email: "etudiant4@edutruck.local",
    classe: "Classe-Test",
  },
  {
    nomUtilisateur: "etudiant5",
    nom: "Student",
    prenom: "Five",
    email: "etudiant5@edutruck.local",
    classe: "Classe-Test",
  },
];

async function createUsers(users, role, transaction) {
  let created = 0;
  let skipped = 0;

  for (const user of users) {
    // Vérifier si l'email existe déjà.
    const existingEmail = await Utilisateur.findOne({
      where: { email: user.email },
      transaction,
    });

    if (existingEmail) {
      console.log(`SKIP: ${user.email} existe déjà.`);
      skipped++;
      continue;
    }

    // Vérifier si le nom d'utilisateur est déjà utilisé.
    const existingUsername = await Utilisateur.findOne({
      where: { nomUtilisateur: user.nomUtilisateur },
      transaction,
    });

    if (existingUsername) {
      throw new Error(
        `Conflit: username "${user.nomUtilisateur}" appartient à un autre compte.`,
      );
    }

    const hashedPassword = await bcrypt.hash(PASSWORD, SALT_ROUNDS);

    await Utilisateur.create(
      {
        ...user,
        motDePasse: hashedPassword,
        role,
        actif: true,
        doitChangerMotDePasse: false,
      },
      { transaction },
    );

    console.log(`CREATED: ${user.email} (${role})`);
    created++;
  }

  return { created, skipped };
}

async function seed() {
  try {
    await sequelize.authenticate();
    console.log("Database connected.");

    const result = await sequelize.transaction(async (transaction) => {
      // Admin et utilisateurs existants ne sont jamais modifiés.
      const teacherResult = await createUsers(
        teachers,
        "enseignant",
        transaction,
      );

      const studentResult = await createUsers(
        students,
        "etudiant",
        transaction,
      );

      return { teacherResult, studentResult };
    });

    console.log("\n========== SEED SUMMARY ==========");
    console.log("Teachers created:", result.teacherResult.created);
    console.log("Teachers skipped:", result.teacherResult.skipped);
    console.log("Students created:", result.studentResult.created);
    console.log("Students skipped:", result.studentResult.skipped);
    console.log("==================================");
  } catch (error) {
    console.error("Seeder failed:", error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seed();
