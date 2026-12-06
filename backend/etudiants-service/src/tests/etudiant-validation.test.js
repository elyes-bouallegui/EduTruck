
const test = require("node:test");
const assert = require("node:assert/strict");

const Etudiant = require("../models/Etudiant");

const base = {
  idUtilisateur: 999999,
};

test("Etudiant Model Validation", async (t) => {
  await t.test("accepts an incomplete profile with NON_RENSEIGNE", async () => {
    const etudiant = Etudiant.build(base);

    await assert.doesNotReject(() => etudiant.validate());
  });

  await t.test("accepts a valid birth date", async () => {
    const etudiant = Etudiant.build({
      ...base,
      dateNaissance: "2003-05-15",
    });

    await assert.doesNotReject(() => etudiant.validate());
  });

  await t.test("rejects an invalid birth date", async () => {
    const etudiant = Etudiant.build({
      ...base,
      dateNaissance: "2003-02-30",
    });

    await assert.rejects(() => etudiant.validate());
  });

  await t.test("rejects a future birth date", async () => {
    const etudiant = Etudiant.build({
      ...base,
      dateNaissance: "2099-01-01",
    });

    await assert.rejects(() => etudiant.validate());
  });

  await t.test("rejects an invalid CIN", async () => {
    const etudiant = Etudiant.build({
      ...base,
      cin: "12345",
    });

    await assert.rejects(() => etudiant.validate());
  });

  await t.test("rejects EN_ATTENTE without a complete academic profile", async () => {
    const etudiant = Etudiant.build({
      ...base,
      statutAcademique: "EN_ATTENTE",
    });

    await assert.rejects(() => etudiant.validate());
  });
});
