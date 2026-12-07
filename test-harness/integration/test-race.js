const L = require("../shared/lib");
const { check, section, call } = L;
(async () => {
  const path = require("path");

  const ids = JSON.parse(
    L.execSync(
      `node "${path.resolve(__dirname, "..", "test_auth_service", "seed-auth.js")}"`,
    )
      .toString()
      .trim()
      .split("\n")
      .pop(),
  );
  const edb = L.pg("etudiants_test_db");
  await edb.connect();
  await edb.query("TRUNCATE TABLE etudiants");
  L.start("auth", L.A, { PORT: "3002" });
  L.start("etu", L.E, { PORT: "3006" });
  await L.waitPort(3002, "/soap/auth?wsdl");
  await L.waitPort(3006, "/health");
  const c = await L.client("http://localhost:3006/soap/etudiants?wsdl");
  const A = L.tok(ids.admin, "admin");
  const mk = (id, n) =>
    call(c, "creerEtudiant", {
      jeton: A,
      idUtilisateur: id,
      numeroEtudiant: n,
      niveau: "1",
      filiere: "SI",
      specialite: "Génie Logiciel et Systèmes d'Information (GLSI)",
      dateInscription: "2025-09-15",
    });
  section("Concurrent creation races");
  let rs = await Promise.all(
    Array.from({ length: 8 }, (_, i) => mk(ids.etu, "RACE-ID-" + i)),
  );
  const okN = rs.filter((r) => r.success).length;
  check(
    "same idUtilisateur x8 in parallel: exactly 1 created",
    okN === 1 &&
      (await edb.query("select count(*) from etudiants")).rows[0].count === "1",
    rs.map((r) => r.code + ":" + r.message),
  );
  check(
    "losers get clean DONNEES_INVALIDES (not ERREUR)",
    rs.filter((r) => !r.success).every((r) => r.code === "DONNEES_INVALIDES"),
    rs.map((r) => r.code),
  );
  await edb.query("TRUNCATE TABLE etudiants");
  rs = await Promise.all(
    [ids.etu, ids.etu2, ids.etu3].map((id) => mk(id, "RACE-NUM")),
  );
  check(
    "same numeroEtudiant for 3 different students in parallel: exactly 1 created",
    rs.filter((r) => r.success).length === 1 &&
      (await edb.query("select count(*) from etudiants")).rows[0].count === "1",
    rs.map((r) => r.code + ":" + r.message),
  );
  check(
    "losers get clean DONNEES_INVALIDES mentioning the numero",
    rs
      .filter((r) => !r.success)
      .every(
        (r) => r.code === "DONNEES_INVALIDES" && /numéro/i.test(r.message),
      ),
    rs.map((r) => r.message),
  );
  const r2 = await Promise.all(
    Array.from({ length: 6 }, () =>
      call(c, "supprimerEtudiant", { jeton: A, idUtilisateur: ids.etu }),
    ),
  );
  check(
    "parallel soft-deletes all succeed idempotently, row remains",
    r2.every((r) => r.success) &&
      (await edb.query("select count(*) from etudiants")).rows[0].count === "1",
  );
  await edb.end();
  await L.stopAll();
  process.exit(L.summary() ? 1 : 0);
})().catch(async (e) => {
  console.error("HARNESS ERROR", e);
  await L.stopAll();
  process.exit(2);
});
