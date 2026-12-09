const fs = require("fs");
const path = require("path");
const sequelize = require("../src/config/config");

const {
  Matiere,
  EnseignantMatiere,
  EnseignantSpecialite,
} = require("../src/models");
const { NIVEAUX, FILIERES, SPECIALITES } = require("../src/config/classes");
const { MATIERES, ENSEIGNANTS } = require("./seedData");

const MAX_COEFFICIENT = 5;
const ROLES = ["Responsable", "Co-enseignant", "TP"];

const IDS_FILE =
  process.env.TEACHER_IDS_FILE ||
  path.resolve(__dirname, "../../authentication-service/seeders/teacherIds.json");

const resoudreEnseignants = () => {
  const ids = fs.existsSync(IDS_FILE)
    ? JSON.parse(fs.readFileSync(IDS_FILE, "utf8"))
    : {};

  return ENSEIGNANTS.map((e) => {
    const enseignantId = e.enseignantId ?? ids[e.nomUtilisateur];
    if (!Number.isInteger(enseignantId) || enseignantId <= 0) {
      throw new Error(
        `Id introuvable pour "${e.nomUtilisateur}" : lancez seedUsers.js et vérifiez ${IDS_FILE}`,
      );
    }
    return { ...e, enseignantId };
  });
};

// Même règles que le contrôleur : on échoue ici plutôt que d'écrire des données invalides
const verifierMatiere = (m) => {
  const ok =
    m.nom_matiere?.trim() &&
    m.coefficient > 0 &&
    m.coefficient <= MAX_COEFFICIENT &&
    NIVEAUX.includes(m.niveau) &&
    FILIERES[m.filiere] &&
    FILIERES[m.filiere].niveaux.includes(m.niveau) &&
    FILIERES[m.filiere].specialites.includes(m.specialite);
  if (!ok) throw new Error(`Matière invalide : ${JSON.stringify(m)}`);
};

async function seed() {
  const reset = process.argv.includes("--reset");

  MATIERES.forEach(verifierMatiere);
  ENSEIGNANTS.forEach((e) =>
    e.specialites.forEach((sp) => {
      if (!SPECIALITES.includes(sp))
        throw new Error(`Spécialité inconnue : ${sp}`);
    }),
  );

  const enseignants = resoudreEnseignants();

  await sequelize.authenticate();
  await sequelize.sync(); // crée seulement les tables manquantes (ne modifie pas les existantes)

  if (reset) {
    await EnseignantMatiere.destroy({ where: {} });
    await EnseignantSpecialite.destroy({ where: {} });
    await Matiere.destroy({ where: {} });
    console.log("Tables vidées (--reset).");
  }

  // ---- Matières ----
  let created = 0;
  const byKey = new Map();

  for (const m of MATIERES) {
    const [row, isNew] = await Matiere.findOrCreate({
      where: {
        nom_matiere: m.nom_matiere,
        niveau: m.niveau,
        filiere: m.filiere,
        specialite: m.specialite,
      },
      defaults: {
        coefficient: m.coefficient,
        description: m.description || null,
      },
    });
    if (isNew) created++;
    byKey.set(`${m.nom_matiere}|${m.niveau}|${m.filiere}`, row);
  }
  console.log(
    `Matières : ${created} créée(s), ${MATIERES.length - created} déjà présente(s).`,
  );

  // ---- Enseignants : spécialités + affectations ----
  for (const e of enseignants) {
    for (const specialite of e.specialites) {
      await EnseignantSpecialite.findOrCreate({
        where: { enseignantId: e.enseignantId, specialite },
      });
    }

    for (const a of e.affectations || []) {
      if (!ROLES.includes(a.role)) throw new Error(`Rôle inconnu : ${a.role}`);

      const matiere = byKey.get(`${a.matiere}|${a.niveau}|${a.filiere}`);
      if (!matiere)
        throw new Error(
          `Matière introuvable pour l'affectation : ${a.matiere}`,
        );

      const flags = {
        isResponsable: a.role === "Responsable",
        isCoEnseignant: a.role === "Co-enseignant",
        isTP: a.role === "TP",
      };

      const [aff, isNew] = await EnseignantMatiere.findOrCreate({
        where: { enseignantId: e.enseignantId, matiereId: matiere.id },
        defaults: flags,
      });
      if (!isNew) await aff.update(flags);
    }
  }
  console.log(`Enseignants semés : ${ENSEIGNANTS.length}.`);

  // ---- Option --teachers=ids : toutes les spécialités ----
  const arg = process.argv.find((x) => x.startsWith("--teachers="));
  if (arg) {
    const ids = arg
      .split("=")[1]
      .split(",")
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);

    for (const enseignantId of ids) {
      for (const specialite of SPECIALITES) {
        await EnseignantSpecialite.findOrCreate({
          where: { enseignantId, specialite },
        });
      }
    }
    console.log(
      `Toutes les spécialités données à : ${ids.join(", ") || "(aucun id valide)"}.`,
    );
  }
}

seed()
  .then(() => sequelize.close())
  .catch(async (error) => {
    console.error("Seed échoué :", error.message);
    await sequelize.close();
    process.exit(1);
  });
