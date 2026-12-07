"use strict";

const path = require("path");

const SERVICE_ROOT = path.resolve(
  __dirname,
  "..",
  "..",
  "backend",
  "etudiants-service",
);

const TEST_DB = "etudiants_test_db";

// Load service environment, but never trust its DB_NAME.
require(path.join(SERVICE_ROOT, "node_modules", "dotenv")).config({
  path: path.join(SERVICE_ROOT, ".env"),
});

process.env.DB_NAME = TEST_DB;

// Load Sequelize only after forcing the test database.
const sequelize = require(path.join(SERVICE_ROOT, "src", "config", "config"));
const { Etudiant } = require(path.join(SERVICE_ROOT, "src", "models"));
const { FILIERES } = require(
  path.join(SERVICE_ROOT, "src", "config", "classes"),
);

let pass = 0;
let fail = 0;
let nextId = 1000000000;

const createdIds = new Set();

const check = (name, condition, details) => {
  if (condition) {
    pass++;
    console.log(`PASS  ${name}`);
  } else {
    fail++;
    console.log(
      `FAIL  ${name}${details === undefined ? "" : ` -> ${JSON.stringify(details)}`}`,
    );
  }
};

const base = {
  niveau: "1",
  filiere: "SI",
  specialite: FILIERES.SI.specialites[0],
  statutAcademique: "NON_RENSEIGNE",
};

const tryCreate = async (overrides = {}) => {
  const id = nextId++;

  try {
    const student = await Etudiant.create({
      idUtilisateur: id,
      ...base,
      ...overrides,
    });

    createdIds.add(id);
    return { student };
  } catch (error) {
    return { error };
  }
};

const errorMessage = (result) => {
  if (!result.error) return "";

  if (result.error.errors) {
    return result.error.errors.map((item) => item.message).join(" | ");
  }

  return result.error.message;
};

const expectValidationError = async (name, overrides) => {
  const result = await tryCreate(overrides);

  check(
    name,
    !!result.error && result.error.name === "SequelizeValidationError",
    errorMessage(result) || "Record accepted",
  );
};

(async () => {
  try {
    await sequelize.authenticate();

    const [databaseRows] = await sequelize.query(
      "SELECT current_database() AS database",
    );

    const currentDatabase = databaseRows[0]?.database;

    if (currentDatabase !== TEST_DB) {
      throw new Error(
        `Unsafe database connection: expected ${TEST_DB}, got ${currentDatabase}`,
      );
    }

    console.log(`Connected safely to ${currentDatabase}`);

    check(
      "no defaultScope configured",
      Object.keys(Etudiant.options.defaultScope || {}).length === 0,
    );

    check(
      "idUtilisateur is not autoIncrement",
      !Etudiant.rawAttributes.idUtilisateur.autoIncrement,
    );

    // Valid academic combinations.
    let combinationCount = 0;
    const invalidCombinations = [];

    for (const [filiere, config] of Object.entries(FILIERES)) {
      for (const niveau of config.niveaux) {
        for (const specialite of config.specialites) {
          const result = await tryCreate({
            numeroEtudiant: `VALID-${combinationCount}`,
            niveau,
            filiere,
            specialite,
            statutAcademique: "APPROUVE",
          });

          if (result.error) {
            invalidCombinations.push({
              filiere,
              niveau,
              specialite,
              error: errorMessage(result),
            });
          }

          combinationCount++;
        }
      }
    }

    check(
      `all ${combinationCount} valid academic combinations accepted`,
      invalidCombinations.length === 0,
      invalidCombinations,
    );

    // Invalid academic combinations.
    await expectValidationError("SI + niveau M rejected", {
      niveau: "M",
      statutAcademique: "APPROUVE",
    });

    await expectValidationError("MPGM + niveau 1 rejected", {
      filiere: "MPGM",
      niveau: "1",
      specialite: FILIERES.MPGM.specialites[0],
      statutAcademique: "APPROUVE",
    });

    await expectValidationError("niveau 4 rejected", {
      niveau: "4",
      statutAcademique: "APPROUVE",
    });

    await expectValidationError("unknown filiere rejected", {
      filiere: "XYZ",
      statutAcademique: "APPROUVE",
    });

    await expectValidationError('filiere "constructor" rejected', {
      filiere: "constructor",
      statutAcademique: "APPROUVE",
    });

    await expectValidationError('filiere "__proto__" rejected', {
      filiere: "__proto__",
      statutAcademique: "APPROUVE",
    });

    await expectValidationError('filiere "toString" rejected', {
      filiere: "toString",
      statutAcademique: "APPROUVE",
    });

    await expectValidationError("lowercase filiere rejected", {
      filiere: "si",
      statutAcademique: "APPROUVE",
    });

    await expectValidationError("empty specialite rejected", {
      specialite: "",
      statutAcademique: "APPROUVE",
    });

    await expectValidationError("null niveau rejected", {
      niveau: null,
      statutAcademique: "APPROUVE",
    });

    // Incomplete profiles are allowed for NON_RENSEIGNE and REFUSE.
    let result = await tryCreate({
      niveau: null,
      filiere: null,
      specialite: null,
    });

    check(
      "incomplete profile accepted with NON_RENSEIGNE",
      !!result.student,
      errorMessage(result),
    );

    result = await tryCreate({
      niveau: null,
      filiere: null,
      specialite: null,
      statutAcademique: "REFUSE",
    });

    check(
      "incomplete profile accepted with REFUSE",
      !!result.student,
      errorMessage(result),
    );

    await expectValidationError("incomplete profile rejected with EN_ATTENTE", {
      niveau: null,
      filiere: null,
      specialite: null,
      statutAcademique: "EN_ATTENTE",
    });

    // Student number.
    result = await tryCreate({ numeroEtudiant: null });
    check(
      "null numeroEtudiant accepted",
      !!result.student,
      errorMessage(result),
    );

    result = await tryCreate({ numeroEtudiant: "" });
    check(
      "empty numeroEtudiant accepted",
      !!result.student,
      errorMessage(result),
    );

    result = await tryCreate({ numeroEtudiant: "   " });
    check(
      "whitespace numeroEtudiant accepted as absent",
      !!result.student,
      errorMessage(result),
    );

    await expectValidationError("numero with 31 characters rejected", {
      numeroEtudiant: "A".repeat(31),
    });

    await expectValidationError("numero containing spaces rejected", {
      numeroEtudiant: "AB 123",
    });

    await expectValidationError("numero containing # rejected", {
      numeroEtudiant: "AB#1",
    });

    await expectValidationError("numero containing accents rejected", {
      numeroEtudiant: "\u00e9t\u00e91",
    });

    result = await tryCreate({ numeroEtudiant: "A".repeat(30) });
    check(
      "numero exactly 30 characters accepted",
      !!result.student,
      errorMessage(result),
    );

    result = await tryCreate({ numeroEtudiant: "ISI-2024/001_a" });
    check(
      "numero with -, /, _ and digits accepted",
      !!result.student,
      errorMessage(result),
    );

    result = await tryCreate({ numeroEtudiant: "   TRIM-ME  " });
    check(
      "numero trimmed before storing",
      !!result.student && result.student.numeroEtudiant === "TRIM-ME",
      result.student?.numeroEtudiant,
    );

    result = await tryCreate({ numeroEtudiant: "TRIM-ME" });
    check(
      "duplicate numero rejected",
      !!result.error && result.error.name === "SequelizeUniqueConstraintError",
      errorMessage(result),
    );

    // Date of birth.
    await expectValidationError("invalid date 2026-02-30 rejected", {
      dateNaissance: "2026-02-30",
    });

    await expectValidationError("invalid date 2025-02-29 rejected", {
      dateNaissance: "2025-02-29",
    });

    await expectValidationError("month 13 rejected", {
      dateNaissance: "2025-13-01",
    });

    await expectValidationError("invalid date text rejected", {
      dateNaissance: "not-a-date",
    });

    await expectValidationError("future date rejected", {
      dateNaissance: "2099-01-01",
    });

    const today = new Date();
    const pad = (value) => String(value).padStart(2, "0");

    const todayValue = [
      today.getFullYear(),
      pad(today.getMonth() + 1),
      pad(today.getDate()),
    ].join("-");

    result = await tryCreate({ dateNaissance: todayValue });
    check(
      "today accepted as dateNaissance",
      !!result.student,
      errorMessage(result),
    );

    result = await tryCreate({ dateNaissance: "2000-02-29" });
    check("valid leap date accepted", !!result.student, errorMessage(result));

    if (result.student) {
      const saved = await Etudiant.findByPk(result.student.idUtilisateur);

      check(
        "dateNaissance read back as YYYY-MM-DD",
        saved?.dateNaissance === "2000-02-29",
        saved?.dateNaissance,
      );
    }

    // CIN.
    await expectValidationError("CIN shorter than 8 digits rejected", {
      cin: "1234567",
    });

    await expectValidationError("CIN longer than 8 digits rejected", {
      cin: "123456789",
    });

    await expectValidationError("CIN containing letters rejected", {
      cin: "1234ABCD",
    });

    result = await tryCreate({ cin: "12345678" });
    check("valid 8-digit CIN accepted", !!result.student, errorMessage(result));

    result = await tryCreate({ cin: "12345678" });
    check(
      "duplicate CIN rejected by unique index",
      !!result.error && result.error.name === "SequelizeUniqueConstraintError",
      errorMessage(result),
    );

    result = await tryCreate({ cin: null });
    check("null CIN accepted", !!result.student, errorMessage(result));

    // Primary key and defaults.
    try {
      await Etudiant.create({
        ...base,
        numeroEtudiant: "NO-ID",
      });
      check("missing idUtilisateur rejected", false, "Record accepted");
    } catch (error) {
      check("missing idUtilisateur rejected", true);
    }

    result = await tryCreate({ numeroEtudiant: "DEFAULT-ACTIF" });
    check(
      "actif defaults to true",
      !!result.student && result.student.actif === true,
      result.student?.actif,
    );

    result = await tryCreate({ numeroEtudiant: "DEFAULT-STATUS" });
    check(
      "statutAcademique defaults to NON_RENSEIGNE",
      !!result.student && result.student.statutAcademique === "NON_RENSEIGNE",
      result.student?.statutAcademique,
    );

    // Updates.
    result = await tryCreate({
      numeroEtudiant: "UPDATE-TEST",
      statutAcademique: "APPROUVE",
    });

    if (!result.student) {
      check("update test record created", false, errorMessage(result));
    } else {
      let student = await Etudiant.findByPk(result.student.idUtilisateur);

      student.niveau = "M";

      let saveError;

      try {
        await student.save();
      } catch (error) {
        saveError = error;
      }

      check(
        "invalid academic update rejected",
        !!saveError && saveError.name === "SequelizeValidationError",
        saveError?.message,
      );

      student = await Etudiant.findByPk(result.student.idUtilisateur);

      check(
        "rejected update not persisted",
        student?.niveau === "1",
        student?.niveau,
      );

      student.niveau = "2";
      await student.save();

      student = await Etudiant.findByPk(result.student.idUtilisateur);

      check("valid update persisted", student?.niveau === "2", student?.niveau);

      student.set({
        filiere: "EEA",
        specialite: "Automatique",
      });

      await student.save();

      student = await Etudiant.findByPk(result.student.idUtilisateur);

      check(
        "filiere and specialite updated together",
        student?.filiere === "EEA" && student?.specialite === "Automatique",
        student?.toJSON(),
      );

      student.actif = false;
      await student.save();

      check(
        "inactive record remains visible",
        !!(await Etudiant.findByPk(student.idUtilisateur)),
      );
    }

    console.log(`\n${pass} passed, ${fail} failed`);
  } catch (error) {
    console.error("HARNESS ERROR", error);
    process.exitCode = 2;
  } finally {
    // Cleanup only records created by this test, after DB identity verification.
    try {
      if (sequelize.connectionManager.hasConnection) {
        const [rows] = await sequelize.query(
          "SELECT current_database() AS database",
        );

        if (rows[0]?.database === TEST_DB && createdIds.size > 0) {
          await Etudiant.destroy({
            where: {
              idUtilisateur: [...createdIds],
            },
          });

          console.log(`Cleaned ${createdIds.size} test records.`);
        }
      }
    } catch (cleanupError) {
      console.error("CLEANUP ERROR", cleanupError.message);
      process.exitCode = 2;
    }

    await sequelize.close();
  }

  if (fail > 0 && !process.exitCode) {
    process.exitCode = 1;
  }
})();
