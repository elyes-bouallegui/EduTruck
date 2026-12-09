require("dotenv").config();

const fs = require("fs");
const path = require("path");
const bcrypt = require("bcrypt");
const { sequelize } = require("../src/config/config");
const Utilisateur = require("../src/models/Utilisateur");

const PASSWORD = "User@123";
const SALT_ROUNDS = 10;

const IDS_FILE =
  process.env.TEACHER_IDS_FILE || path.join(__dirname, "teacherIds.json");

const teachers = [
  {
    nomUtilisateur: "ali@gmail.com",
    nom: "Ben salah",
    prenom: "Mr Ali",
    email: "ali@gmail.com",
  },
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
  const ids = {};

  for (const user of users) {
    const existingEmail = await Utilisateur.findOne({
      where: { email: user.email },
      transaction,
    });
    const existingUsername = await Utilisateur.findOne({
      where: { nomUtilisateur: user.nomUtilisateur },
      transaction,
    });

    if (existingEmail) {
      if (
        existingEmail.get("role") !== role ||
        existingEmail.get("nomUtilisateur") !== user.nomUtilisateur
      ) {
        throw new Error(
          `Conflit: email "${user.email}" déjà utilisé par un autre compte.`,
        );
      }
      if (
        existingUsername &&
        existingUsername.get(Utilisateur.primaryKeyAttribute) !==
          existingEmail.get(Utilisateur.primaryKeyAttribute)
      ) {
        throw new Error(
          `Conflit: username "${user.nomUtilisateur}" appartient à un autre compte.`,
        );
      }
      const id = existingEmail.get(Utilisateur.primaryKeyAttribute);
      if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
        throw new Error(`ID invalide pour ${user.nomUtilisateur}`);
      }
      ids[user.nomUtilisateur] = Number(id);
      console.log(`SKIP: ${user.nomUtilisateur} existe déjà (ID: ${id}).`);
      skipped++;
      continue;
    }

    if (existingUsername) {
      throw new Error(
        `Conflit: username "${user.nomUtilisateur}" existe déjà avec un autre email.`,
      );
    }

    const hashedPassword = await bcrypt.hash(PASSWORD, SALT_ROUNDS);
    const row = await Utilisateur.create(
      {
        ...user,
        motDePasse: hashedPassword,
        role,
        actif: true,
        doitChangerMotDePasse: false,
      },
      { transaction },
    );
    const id = row.get(Utilisateur.primaryKeyAttribute);
    if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
      throw new Error(`ID invalide pour ${user.nomUtilisateur}`);
    }
    ids[user.nomUtilisateur] = Number(id);
    console.log(`CREATED: ${user.nomUtilisateur} (ID: ${id}, ${role})`);
    created++;
  }
  return { created, skipped, ids };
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

    fs.mkdirSync(path.dirname(IDS_FILE), { recursive: true });
    fs.writeFileSync(
      IDS_FILE,
      JSON.stringify(result.teacherResult.ids, null, 2),
      "utf8",
    );
    console.log(`IDs des enseignants écrits dans: ${IDS_FILE}`);

    console.log("\n========== SEED SUMMARY ==========");
    console.log("Teachers created:", result.teacherResult.created);
    console.log("Teachers skipped:", result.teacherResult.skipped);
    console.log("Students created:", result.studentResult.created);
    console.log("Students skipped:", result.studentResult.skipped);
    console.log("==================================");
    console.log("\nTeacher IDs:");
    console.log(JSON.stringify(result.teacherResult.ids, null, 2));
  } catch (error) {
    console.error("Seeder failed:", error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seed();
