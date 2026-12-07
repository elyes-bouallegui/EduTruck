const L = require("../shared/lib");
const { check, section, tok, call, arr, sleep } = L;
const fs = require("fs");

(async () => {
  // ---------- setup (sandbox DBs only) ----------
  const ids = JSON.parse(
    L.execSync(
      `node "${require("path").join(__dirname, "..", "test_auth_service", "seed-auth.js")}"`,
    )
      .toString()
      .trim()
      .split("\n")
      .pop(),
  );
  const { admin, adminInactif, etu, etu2, etuInactif, ens, etu3 } = ids;
  const edb = L.pg("etudiants_test_db");
  await edb.connect();
  const adb = L.pg("authentication_test_db");
  await adb.connect();
  await edb.query("TRUNCATE TABLE etudiants");
  const count = async (w = "") =>
    Number(
      (await edb.query(`select count(*) from etudiants ${w}`)).rows[0].count,
    );
  const row = async (id) =>
    (await edb.query('select * from etudiants where "idUtilisateur"=$1', [id]))
      .rows[0];

  L.start("auth", L.A, { PORT: "3002" });
  L.start("etu", L.E, { PORT: "3006" });
  check("auth service up", await L.waitPort(3002, "/soap/auth?wsdl"));
  check("etudiants service up", await L.waitPort(3006, "/health"));
  const H = await L.httpGet(3006, "/health");
  check(
    "/health returns 200 + JSON",
    H.status === 200 && JSON.parse(H.body).success === true,
    H,
  );
  const W = await L.httpGet(3006, "/soap/etudiants?wsdl");
  check(
    "/soap/etudiants?wsdl served",
    W.status === 200 && W.body.includes("http://example.com/etudiants"),
    W.status,
  );

  const c = await L.client("http://localhost:3006/soap/etudiants?wsdl");
  const OPS = [
    "creerEtudiant",
    "obtenirEtudiant",
    "listerEtudiants",
    "modifierEtudiant",
    "supprimerEtudiant",
    "verifierExistenceEtudiant",
  ];
  const desc = c.describe().EtudiantsService.EtudiantsServicePort;
  check(
    "WSDL exposes exactly the 6 operations",
    JSON.stringify(Object.keys(desc).sort()) ===
      JSON.stringify([...OPS].sort()),
    Object.keys(desc),
  );
  for (const op of OPS)
    check(
      `WSDL ${op}: request starts with jeton`,
      Object.keys(desc[op].input)[0] === "jeton",
      desc[op].input,
    );

  const ADMIN = tok(admin, "admin"),
    ETU = tok(etu, "etudiant"),
    ETU2 = tok(etu2, "etudiant"),
    ENS = tok(ens, "enseignant");
  const good = {
    idUtilisateur: etu,
    numeroEtudiant: "SI-2025/001",
    niveau: "1",
    filiere: "SI",
    specialite: "Génie Logiciel et Systèmes d'Information (GLSI)",
    dateInscription: "2025-09-15",
  };
  const create = (over = {}, jeton = ADMIN) =>
    call(c, "creerEtudiant", { jeton, ...good, ...over });

  // ---------- static security checks ----------
  section("No local JWT verification in etudiants-service");
  const pkg = JSON.parse(fs.readFileSync(L.E + "/package.json", "utf8"));
  check(
    "package.json has no jsonwebtoken",
    !JSON.stringify(pkg).includes("jsonwebtoken"),
  );
  const path = require("path");

  const findJwtReferences = (dir) => {
    const matches = [];

    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (entry.name !== "node_modules") {
          matches.push(...findJwtReferences(path.join(dir, entry.name)));
        }
        continue;
      }

      if (!entry.isFile() || entry.name === "package-lock.json") {
        continue;
      }

      const file = path.join(dir, entry.name);
      const content = fs.readFileSync(file, "utf8");

      if (/jsonwebtoken|JWT_SECRET|jwt\.verify/i.test(content)) {
        matches.push(file);
      }
    }

    return matches;
  };

  const src = findJwtReferences(L.E).join("\n");
  check(
    "no jsonwebtoken / JWT_SECRET / jwt.verify anywhere in the service",
    src === "",
    src,
  );
  check(
    "node_modules has no jsonwebtoken",
    !fs.existsSync(L.E + "/node_modules/jsonwebtoken"),
  );
  check(
    ".env.example has no JWT_SECRET",
    !fs.readFileSync(L.E + "/.env.example", "utf8").includes("JWT"),
  );

  // ---------- authentication ----------
  section("Authentication (token validated via Auth SOAP)");
  const bad = async (name, jeton, code) => {
    for (const [op, args] of [
      ["creerEtudiant", good],
      ["obtenirEtudiant", { idUtilisateur: etu }],
      ["listerEtudiants", {}],
      ["modifierEtudiant", { idUtilisateur: etu, niveau: "2" }],
      ["supprimerEtudiant", { idUtilisateur: etu }],
      ["verifierExistenceEtudiant", { idUtilisateur: etu }],
    ]) {
      const r = await call(c, op, { jeton, ...args });
      check(
        `${name}: ${op} -> ${code}`,
        r.success === false && r.code === code && !r.etudiant && !r.etudiants,
        r,
      );
    }
  };
  await bad("missing token", "", "NON_AUTORISE");
  await bad("garbage token", "garbage.token.value", "NON_AUTORISE");
  await bad(
    "expired token",
    tok(admin, "admin", { expiresIn: -60 }),
    "NON_AUTORISE",
  );
  await bad(
    "wrong signature",
    L.jwt.sign({ sub: String(admin), role: "admin" }, "other-secret"),
    "NON_AUTORISE",
  );
  await bad("token of unknown user", tok(98765, "admin"), "NON_AUTORISE");
  await bad(
    "token of INACTIVE account (even with admin role in JWT)",
    tok(etuInactif, "admin"),
    "INACTIF",
  );
  await bad("token of INACTIVE admin", tok(adminInactif, "admin"), "INACTIF");
  check("nothing was created by unauthenticated calls", (await count()) === 0);

  // ---------- authorization matrix: teachers & students ----------
  section("Authorization: teacher denied everywhere");
  for (const [op, args] of [
    ["creerEtudiant", good],
    ["obtenirEtudiant", { idUtilisateur: etu }],
    ["listerEtudiants", {}],
    ["modifierEtudiant", { idUtilisateur: etu, niveau: "2" }],
    ["supprimerEtudiant", { idUtilisateur: etu }],
    ["verifierExistenceEtudiant", { idUtilisateur: etu }],
    ["verifierExistenceEtudiant", { idUtilisateur: ens }],
  ]) {
    const r = await call(c, op, { jeton: ENS, ...args });
    check(
      `teacher: ${op} -> NON_AUTORISE`,
      r.success === false && r.code === "NON_AUTORISE",
      r,
    );
  }
  section("Authorization: JWT role is never trusted");
  const forged = await create({}, tok(etu, "admin"));
  check(
    "student with forged admin role in JWT cannot create",
    forged.code === "NON_AUTORISE" && (await count()) === 0,
    forged,
  );
  const staleAdmin = await call(c, "listerEtudiants", {
    jeton: tok(etu, "admin"),
  });
  check(
    "student with forged admin role cannot list",
    staleAdmin.code === "NON_AUTORISE",
    staleAdmin,
  );

  // ---------- creerEtudiant ----------
  section("creerEtudiant");
  let r = await create();
  check(
    "admin creates student",
    r.success === true &&
      r.code === "OK" &&
      r.etudiant &&
      r.etudiant.idUtilisateur === etu &&
      r.etudiant.actif === true,
    r,
  );
  check(
    "create: returned fields correct (dateInscription string, ISO timestamps)",
    r.etudiant.dateInscription === "2025-09-15" &&
      r.etudiant.numeroEtudiant === "SI-2025/001" &&
      !isNaN(Date.parse(r.etudiant.createdAt)),
    r.etudiant,
  );
  let dbr = await row(etu);
  check(
    "create: row persisted & active",
    dbr && dbr.actif === true && dbr.niveau === "1" && dbr.filiere === "SI",
    dbr,
  );
  r = await create();
  check(
    "duplicate student (same idUtilisateur) rejected",
    r.success === false && r.code === "DONNEES_INVALIDES",
    r,
  );
  r = await create({ idUtilisateur: etu2 });
  check(
    "duplicate numeroEtudiant rejected with clear message",
    r.success === false &&
      r.code === "DONNEES_INVALIDES" &&
      /numéro/i.test(r.message),
    r,
  );
  r = await create({ idUtilisateur: etu2, numeroEtudiant: " SI-2025/001 " });
  check(
    "duplicate numero detected after trimming",
    r.code === "DONNEES_INVALIDES" && /numéro/i.test(r.message),
    r,
  );
  const inv = async (name, over, re) => {
    const x = await create({
      idUtilisateur: etu2,
      numeroEtudiant: "ZZ-1",
      ...over,
    });
    check(
      name,
      x.success === false &&
        x.code === "DONNEES_INVALIDES" &&
        (!re || re.test(x.message)),
      x,
    );
  };
  await inv("invalid niveau", { niveau: "9" }, /niveau/i);
  await inv("invalid filiere", { filiere: "XX" }, /filière/i);
  await inv(
    "invalid specialite for filiere",
    { specialite: "Télécommunications" },
    /spécialité/i,
  );
  await inv(
    "filiere not available at niveau (SI + M)",
    { niveau: "M" },
    /niveau/i,
  );
  await inv(
    "MPGM + niveau 1",
    {
      filiere: "MPGM",
      niveau: "1",
      specialite: "Matériaux d'ingénierie et techniques d'industrialisation",
    },
    /niveau/i,
  );
  await inv("numero empty", { numeroEtudiant: "" }, /numéro/i);
  await inv("numero whitespace", { numeroEtudiant: "   " }, /numéro/i);
  await inv("numero > 30", { numeroEtudiant: "A".repeat(31) }, /30/);
  await inv("numero bad chars", { numeroEtudiant: "AB 12#" }, /lettres/i);
  await inv(
    "date invalid calendar (2026-02-30)",
    { dateInscription: "2026-02-30" },
    /valide/i,
  );
  await inv("date future", { dateInscription: "2099-01-01" }, /futur/i);
  await inv("date wrong format", { dateInscription: "15/09/2025" }, /format/i);
  await inv(
    "date without padding 2025-9-1",
    { dateInscription: "2025-9-1" },
    /format/i,
  );
  await inv("date missing", { dateInscription: "" }, /date/i);
  await inv(
    "idUtilisateur not numeric",
    { idUtilisateur: "abc" },
    /identifiant/i,
  );
  await inv("idUtilisateur 0", { idUtilisateur: 0 }, /identifiant/i);
  await inv("idUtilisateur negative", { idUtilisateur: -4 }, /identifiant/i);
  r = await create({
    idUtilisateur: etu2,
    numeroEtudiant: "",
    niveau: "9",
    dateInscription: "x",
  });
  check(
    "several errors reported together",
    r.code === "DONNEES_INVALIDES" &&
      /numéro/i.test(r.message) &&
      /niveau/i.test(r.message) &&
      /date/i.test(r.message),
    r,
  );
  r = await create({ idUtilisateur: ens, numeroEtudiant: "T-1" });
  check(
    "target is a teacher account -> INTROUVABLE",
    r.code === "INTROUVABLE" && !r.success,
    r,
  );
  r = await create({ idUtilisateur: admin, numeroEtudiant: "T-2" });
  check(
    "target is an admin account -> INTROUVABLE",
    r.code === "INTROUVABLE",
    r,
  );
  r = await create({ idUtilisateur: etuInactif, numeroEtudiant: "T-3" });
  check("target auth account inactive -> INACTIF", r.code === "INACTIF", r);
  r = await create({ idUtilisateur: 98765, numeroEtudiant: "T-4" });
  check(
    "target does not exist in auth -> INTROUVABLE",
    r.code === "INTROUVABLE",
    r,
  );
  check(
    "no row created by any rejected creation",
    (await count()) === 1,
    await count(),
  );
  r = await create({
    idUtilisateur: etu2,
    numeroEtudiant: "  se-2025/002  ",
    niveau: "2",
  });
  check(
    "create student 2 (numero trimmed, niveau 2)",
    r.success === true &&
      r.etudiant.numeroEtudiant === "se-2025/002" &&
      r.etudiant.niveau === "2",
    r,
  );
  r = await create({
    idUtilisateur: etu3,
    numeroEtudiant: "M-1",
    niveau: "M",
    filiere: "MRNE",
    specialite: "Nanomatériaux",
    dateInscription: "2024-02-29",
  });
  check("create master student (MRNE/M, leap day date)", r.success === true, r);
  for (const [name, jeton] of [
    ["student", ETU],
    ["teacher", ENS],
  ]) {
    const x = await create(
      { idUtilisateur: 4242, numeroEtudiant: "N-9" },
      jeton,
    );
    check(`${name} cannot create`, x.code === "NON_AUTORISE", x);
  }
  const fresh = (
    await adb.query(
      `INSERT INTO utilisateurs ("nomUtilisateur",email,"motDePasse",role,actif,nom,prenom,"doitChangerMotDePasse","dateCreation","dateModification") VALUES ('fresh@t.tn','fresh@t.tn','x','etudiant',true,'f','f',false,now(),now()) RETURNING "idUtilisateur"`,
    )
  ).rows[0].idUtilisateur;
  for (const bad of [
    `${fresh}abc`,
    `${fresh}.9`,
    `${fresh}e0`,
    `0x${fresh}`,
    `${fresh};1`,
    "1e1",
  ]) {
    const x = await create({
      idUtilisateur: bad,
      numeroEtudiant: "LENIENT-" + String(bad).length,
    });
    check(
      `malformed idUtilisateur ${JSON.stringify(bad)} rejected (no silent truncation)`,
      x.success === false &&
        x.code === "DONNEES_INVALIDES" &&
        !(await row(fresh)),
      x,
    );
  }
  for (const [op, a] of [
    ["obtenirEtudiant", {}],
    ["supprimerEtudiant", {}],
    ["verifierExistenceEtudiant", {}],
    ["modifierEtudiant", { niveau: "2" }],
  ]) {
    const x = await call(c, op, {
      jeton: ADMIN,
      idUtilisateur: `${etu}abc`,
      ...a,
    });
    check(
      `${op}: "${etu}abc" rejected, record ${etu} untouched`,
      x.code === "DONNEES_INVALIDES" && (await row(etu)).actif === true,
      x,
    );
  }
  r = await create({ idUtilisateur: ` ${fresh} `, numeroEtudiant: "WS-OK" });
  check(
    "idUtilisateur with surrounding whitespace is trimmed and accepted",
    r.success === true && r.etudiant.idUtilisateur === fresh,
    r,
  );
  await edb.query('DELETE FROM etudiants WHERE "idUtilisateur"=$1', [fresh]); // sandbox cleanup

  // ---------- obtenirEtudiant ----------
  section("obtenirEtudiant");
  r = await call(c, "obtenirEtudiant", { jeton: ADMIN, idUtilisateur: etu });
  check(
    "admin gets any record",
    r.success && r.etudiant.idUtilisateur === etu,
    r,
  );
  r = await call(c, "obtenirEtudiant", { jeton: ETU, idUtilisateur: etu });
  check(
    "student gets own active record",
    r.success && r.etudiant.idUtilisateur === etu,
    r,
  );
  const other = await call(c, "obtenirEtudiant", {
    jeton: ETU,
    idUtilisateur: etu2,
  });
  const nonexist = await call(c, "obtenirEtudiant", {
    jeton: ETU,
    idUtilisateur: 55555,
  });
  const garbage = await call(c, "obtenirEtudiant", {
    jeton: ETU,
    idUtilisateur: "abc",
  });
  check(
    "student gets another existing student -> NON_AUTORISE, no data",
    other.code === "NON_AUTORISE" && !other.etudiant,
    other,
  );
  check(
    "student asking existing vs nonexistent vs garbage id -> IDENTICAL response (no existence leak)",
    JSON.stringify(other) === JSON.stringify(nonexist) &&
      JSON.stringify(other) === JSON.stringify(garbage),
    [other, nonexist, garbage],
  );
  r = await call(c, "obtenirEtudiant", { jeton: ADMIN, idUtilisateur: 55555 });
  check("admin nonexistent -> INTROUVABLE", r.code === "INTROUVABLE", r);
  r = await call(c, "obtenirEtudiant", { jeton: ADMIN, idUtilisateur: "abc" });
  check(
    "admin invalid id -> DONNEES_INVALIDES",
    r.code === "DONNEES_INVALIDES",
    r,
  );
  r = await call(c, "obtenirEtudiant", { jeton: ENS, idUtilisateur: etu });
  check("teacher denied", r.code === "NON_AUTORISE", r);

  // ---------- verifierExistenceEtudiant ----------
  section("verifierExistenceEtudiant");
  r = await call(c, "verifierExistenceEtudiant", {
    jeton: ADMIN,
    idUtilisateur: etu,
  });
  check(
    "admin: active -> OK existe/actif true",
    r.success === true &&
      r.code === "OK" &&
      r.existe === true &&
      r.actif === true,
    r,
  );
  r = await call(c, "verifierExistenceEtudiant", {
    jeton: ADMIN,
    idUtilisateur: 55555,
  });
  check(
    "admin: nonexistent -> INTROUVABLE existe=false",
    r.success === false && r.code === "INTROUVABLE" && r.existe === false,
    r,
  );
  r = await call(c, "verifierExistenceEtudiant", {
    jeton: ETU,
    idUtilisateur: etu,
  });
  check("student own id -> OK", r.success === true && r.existe === true, r);
  const ro = await call(c, "verifierExistenceEtudiant", {
    jeton: ETU,
    idUtilisateur: etu2,
  });
  const rn = await call(c, "verifierExistenceEtudiant", {
    jeton: ETU,
    idUtilisateur: 55555,
  });
  check(
    "student other id: existing vs nonexistent IDENTICAL NON_AUTORISE, no existe/actif fields",
    ro.code === "NON_AUTORISE" &&
      JSON.stringify(ro) === JSON.stringify(rn) &&
      ro.existe === undefined &&
      ro.actif === undefined,
    [ro, rn],
  );
  r = await call(c, "verifierExistenceEtudiant", {
    jeton: tok(etu3, "etudiant"),
    idUtilisateur: etu3,
  });
  check("student own id (has record) OK", r.success === true, r);
  r = await call(c, "verifierExistenceEtudiant", {
    jeton: ADMIN,
    idUtilisateur: "abc",
  });
  check(
    "admin invalid id -> DONNEES_INVALIDES (no existe field)",
    r.code === "DONNEES_INVALIDES" && r.existe === undefined,
    r,
  );

  // ---------- soft delete ----------
  section("supprimerEtudiant (soft delete) + inactive handling");
  const before = await count();
  r = await call(c, "supprimerEtudiant", { jeton: ADMIN, idUtilisateur: etu2 });
  check("admin soft-deletes student", r.success === true && r.code === "OK", r);
  dbr = await row(etu2);
  check(
    "row still exists with actif=false (no physical delete)",
    !!dbr && dbr.actif === false && (await count()) === before,
    dbr,
  );
  const ai = await call(
    await L.client("http://localhost:3002/soap/auth?wsdl"),
    "identifierUtilisateur",
    { jeton: ETU2 },
  );
  check(
    "Authentication account untouched by soft delete",
    ai.code === "OK" && ai.actif === true,
    ai,
  );
  r = await call(c, "supprimerEtudiant", { jeton: ADMIN, idUtilisateur: etu2 });
  check("soft delete is idempotent", r.success === true, r);
  r = await call(c, "supprimerEtudiant", {
    jeton: ADMIN,
    idUtilisateur: 55555,
  });
  check("delete nonexistent -> INTROUVABLE", r.code === "INTROUVABLE", r);
  r = await call(c, "supprimerEtudiant", {
    jeton: ADMIN,
    idUtilisateur: "abc",
  });
  check(
    "delete invalid id -> DONNEES_INVALIDES",
    r.code === "DONNEES_INVALIDES",
    r,
  );
  for (const [n, j] of [
    ["student (own id)", ETU],
    ["teacher", ENS],
  ]) {
    const x = await call(c, "supprimerEtudiant", {
      jeton: j,
      idUtilisateur: etu,
    });
    check(
      `${n} cannot delete`,
      x.code === "NON_AUTORISE" && (await row(etu)).actif === true,
      x,
    );
  }
  r = await call(c, "obtenirEtudiant", { jeton: ADMIN, idUtilisateur: etu2 });
  check(
    "admin can still read inactive record",
    r.success && r.etudiant.actif === false,
    r,
  );
  r = await call(c, "obtenirEtudiant", { jeton: ETU2, idUtilisateur: etu2 });
  check(
    "student cannot read own INACTIVE record",
    r.success === false && r.code === "INACTIF" && !r.etudiant,
    r,
  );
  check("reads never reactivate", (await row(etu2)).actif === false);
  r = await call(c, "verifierExistenceEtudiant", {
    jeton: ADMIN,
    idUtilisateur: etu2,
  });
  check(
    "admin existence: inactive -> INACTIF, existe=true, actif=false, success=false",
    r.code === "INACTIF" &&
      r.existe === true &&
      r.actif === false &&
      r.success === false,
    r,
  );
  r = await call(c, "verifierExistenceEtudiant", {
    jeton: ETU2,
    idUtilisateur: etu2,
  });
  check(
    "student own inactive -> INACTIF",
    r.code === "INACTIF" && r.existe === true && r.actif === false,
    r,
  );

  // ---------- modifierEtudiant ----------
  section("modifierEtudiant");
  const mod = (over, jeton = ADMIN) =>
    call(c, "modifierEtudiant", { jeton, idUtilisateur: etu, ...over });
  r = await mod({ niveau: "2" });
  check(
    "admin changes niveau 1 -> 2",
    r.success && r.etudiant.niveau === "2" && (await row(etu)).niveau === "2",
    r,
  );
  r = await mod({ filiere: "TIC" });
  check(
    "changing only filiere to incompatible specialite rejected",
    r.code === "DONNEES_INVALIDES" && /spécialité/i.test(r.message),
    r,
  );
  check("rejected change not persisted", (await row(etu)).filiere === "SI");
  r = await mod({
    filiere: "TIC",
    specialite: "Télécommunications",
    niveau: "3",
  });
  check(
    "filiere+specialite+niveau changed together",
    r.success && r.etudiant.filiere === "TIC" && r.etudiant.niveau === "3",
    r,
  );
  r = await mod({ niveau: "M" });
  check(
    "TIC + niveau M rejected (full combination validated)",
    r.code === "DONNEES_INVALIDES",
    r,
  );
  r = await mod({ niveau: "7" });
  check("invalid niveau rejected", r.code === "DONNEES_INVALIDES", r);
  r = await mod({});
  check(
    "no modification supplied -> DONNEES_INVALIDES",
    r.code === "DONNEES_INVALIDES" && /Aucune/.test(r.message),
    r,
  );
  r = await call(c, "modifierEtudiant", {
    jeton: ADMIN,
    idUtilisateur: 55555,
    niveau: "1",
  });
  check("modify nonexistent -> INTROUVABLE", r.code === "INTROUVABLE", r);
  r = await call(c, "modifierEtudiant", {
    jeton: ADMIN,
    idUtilisateur: "abc",
    niveau: "1",
  });
  check(
    "modify invalid id -> DONNEES_INVALIDES",
    r.code === "DONNEES_INVALIDES",
    r,
  );
  const snap = await row(etu);
  await call(c, "modifierEtudiant", {
    jeton: ADMIN,
    idUtilisateur: etu,
    niveau: "2",
    actif: false,
    numeroEtudiant: "HACKED",
    dateInscription: "2000-01-01",
    newId: 12345,
  }).catch(() => {});
  dbr = await row(etu);
  check(
    "non-academic fields / actif cannot be changed through modifierEtudiant",
    dbr.actif === true &&
      dbr.numeroEtudiant === snap.numeroEtudiant &&
      String(dbr.dateInscription) === String(snap.dateInscription) &&
      dbr.idUtilisateur === etu,
    dbr,
  );
  r = await mod({ reactiver: false, niveau: "2" });
  check(
    "reactiver=false cannot deactivate",
    r.success && (await row(etu)).actif === true,
    r,
  );
  r = await mod({ reactiver: true });
  check(
    "reactiver on already-active record is a harmless no-op",
    r.success === true,
    r,
  );
  for (const [n, j] of [
    ["student", ETU],
    ["teacher", ENS],
  ]) {
    const x = await mod({ niveau: "1" }, j);
    check(`${n} cannot modify`, x.code === "NON_AUTORISE", x);
  }

  // ---------- reactivation ----------
  section("Reactivation (admin only, re-verified against Authentication)");
  r = await call(c, "modifierEtudiant", {
    jeton: ETU2,
    idUtilisateur: etu2,
    reactiver: true,
  });
  check(
    "student cannot reactivate own record",
    r.code === "NON_AUTORISE" && (await row(etu2)).actif === false,
    r,
  );
  // auth account deactivated -> reactivation refused
  await adb.query(
    'UPDATE utilisateurs SET actif=false WHERE "idUtilisateur"=$1',
    [etu2],
  );
  r = await call(c, "modifierEtudiant", {
    jeton: ADMIN,
    idUtilisateur: etu2,
    reactiver: true,
    niveau: "1",
  });
  check(
    "reactivation refused when auth account inactive (INACTIF)",
    r.code === "INACTIF" && (await row(etu2)).actif === false,
    r,
  );
  check(
    "...and no partial change saved with refused reactivation",
    (await row(etu2)).niveau === "2",
    await row(etu2),
  );
  // auth account changed to teacher -> refused
  await adb.query(
    `UPDATE utilisateurs SET actif=true, role='enseignant' WHERE "idUtilisateur"=$1`,
    [etu2],
  );
  r = await call(c, "modifierEtudiant", {
    jeton: ADMIN,
    idUtilisateur: etu2,
    reactiver: true,
  });
  check(
    "reactivation refused when auth role no longer etudiant",
    r.code === "INTROUVABLE" && (await row(etu2)).actif === false,
    r,
  );
  // restore valid account -> success
  await adb.query(
    `UPDATE utilisateurs SET role='etudiant' WHERE "idUtilisateur"=$1`,
    [etu2],
  );
  r = await call(c, "modifierEtudiant", {
    jeton: ADMIN,
    idUtilisateur: etu2,
    reactiver: true,
    niveau: "1",
  });
  check(
    "admin reactivates when auth account valid (and updates fields)",
    r.success && r.etudiant.actif === true && r.etudiant.niveau === "1",
    r,
  );
  check("reactivated row persisted active", (await row(etu2)).actif === true);
  r = await call(c, "obtenirEtudiant", { jeton: ETU2, idUtilisateur: etu2 });
  check(
    "student can read own record again after reactivation",
    r.success === true,
    r,
  );

  // ---------- listerEtudiants ----------
  section("listerEtudiants: pagination & filters");
  await edb.query("TRUNCATE TABLE etudiants");
  const rows = [];
  const filieres = [
    ["SI", "Génie Logiciel et Systèmes d'Information (GLSI)", ["1", "2", "3"]],
    ["TIC", "Télécommunications", ["1", "2"]],
    ["MPGE", "Systèmes électriques et énergies renouvelables", ["M"]],
  ];
  let id = 100;
  for (let i = 0; i < 120; i++) {
    const [f, s, nv] = filieres[i % 3];
    rows.push([
      id++,
      `STU-${String(i).padStart(3, "0")}`,
      nv[Math.floor(i / 3) % nv.length],
      f,
      s,
      "2025-09-01",
      i % 10 !== 0,
    ]);
  }
  rows.push(
    [900, "AB_1", "1", "SI", filieres[0][1], "2025-09-01", true],
    [901, "ABX1", "1", "SI", filieres[0][1], "2025-09-01", true],
    [902, "zz-lower", "1", "SI", filieres[0][1], "2025-09-01", true],
  );
  for (const x of rows)
    await edb.query(
      "INSERT INTO etudiants VALUES ($1,$2,$3,$4,$5,$6,$7,now(),now())",
      x,
    );
  const totalActive = Number(
    (await edb.query("select count(*) from etudiants where actif")).rows[0]
      .count,
  );
  const totalAll = await count();
  const list = (o = {}, j = ADMIN) =>
    call(c, "listerEtudiants", { jeton: j, ...o });
  r = await list();
  check(
    "defaults: page 1, limit 20",
    r.success &&
      r.currentPage === 1 &&
      arr(r.etudiants).length === 20 &&
      r.totalItems === totalActive &&
      r.totalPages === Math.ceil(totalActive / 20),
    {
      cp: r.currentPage,
      n: arr(r.etudiants).length,
      ti: r.totalItems,
      tp: r.totalPages,
    },
  );
  check(
    "inactive excluded by default",
    arr(r.etudiants).every((e) => e.actif === true),
  );
  r = await list({ inclureInactifs: true, limit: 100 });
  check(
    "inclureInactifs=true includes inactive",
    r.totalItems === totalAll &&
      arr(r.etudiants).some((e) => e.actif === false),
    r.totalItems,
  );
  r = await list({ inclureInactifs: false });
  check(
    "inclureInactifs=false excludes inactive",
    r.totalItems === totalActive,
    r.totalItems,
  );
  r = await list({ limit: 1000, inclureInactifs: true });
  check(
    "limit 1000 is capped at 100",
    arr(r.etudiants).length === 100 &&
      r.totalPages === Math.ceil(totalAll / 100),
    { n: arr(r.etudiants).length, tp: r.totalPages },
  );
  r = await list({ limit: 7, page: 3 });
  check(
    "page 3 limit 7 -> offset ok",
    r.currentPage === 3 &&
      arr(r.etudiants).length === 7 &&
      r.totalPages === Math.ceil(totalActive / 7),
    r,
  );
  const seen = new Set();
  let pgn = 1,
    lastTP = 1;
  do {
    const x = await list({ limit: 9, page: pgn, inclureInactifs: true });
    arr(x.etudiants).forEach((e) => seen.add(e.idUtilisateur));
    lastTP = x.totalPages;
    pgn++;
  } while (pgn <= lastTP);
  check(
    "paging through all pages: no duplicates/misses (stable order)",
    seen.size === totalAll,
    [seen.size, totalAll],
  );
  r = await list({ page: 999 });
  check(
    "page beyond last -> empty list, totals intact",
    r.success &&
      arr(r.etudiants).length === 0 &&
      r.totalItems === totalActive &&
      r.currentPage === 999,
    r,
  );
  for (const o of [
    { page: 0 },
    { page: -1 },
    { limit: 0 },
    { limit: -5 },
    { page: "abc" },
    { limit: "x" },
  ]) {
    const x = await list(o);
    check(
      `invalid pagination ${JSON.stringify(o)} -> DONNEES_INVALIDES`,
      x.code === "DONNEES_INVALIDES" && !x.etudiants,
      x,
    );
  }
  r = await list({ inclureInactifs: "maybe" });
  check(
    "non-true boolean text is read as false by soap lib (safe: inactive stay hidden)",
    r.success && r.totalItems === totalActive,
    r.totalItems,
  );
  r = await list({ niveau: "M", limit: 100, inclureInactifs: true });
  check(
    "filter niveau=M",
    r.success &&
      r.totalItems > 0 &&
      arr(r.etudiants).every((e) => e.niveau === "M"),
    r.totalItems,
  );
  r = await list({ filiere: "TIC", limit: 100 });
  check(
    "filter filiere=TIC",
    r.totalItems > 0 && arr(r.etudiants).every((e) => e.filiere === "TIC"),
    r.totalItems,
  );
  r = await list({ specialite: "Télécommunications", limit: 100 });
  check(
    "filter specialite",
    r.totalItems > 0 &&
      arr(r.etudiants).every((e) => e.specialite === "Télécommunications"),
  );
  r = await list({ filiere: "SI", niveau: "2", limit: 100 });
  check(
    "combined filters (SI + niveau 2)",
    r.totalItems > 0 &&
      arr(r.etudiants).every((e) => e.filiere === "SI" && e.niveau === "2"),
    r.totalItems,
  );
  r = await list({ recherche: "stu-01" });
  check(
    "student-number search: case-insensitive substring",
    r.totalItems > 0 &&
      arr(r.etudiants).every((e) =>
        e.numeroEtudiant.toLowerCase().includes("stu-01"),
      ),
    r.totalItems,
  );
  r = await list({ recherche: "ZZ-LOW" });
  check(
    "search matches lower-case stored number",
    r.totalItems === 1 && arr(r.etudiants)[0].numeroEtudiant === "zz-lower",
    r,
  );
  r = await list({ recherche: "B_1" });
  check(
    'LIKE wildcard "_" is escaped (matches AB_1 only, not ABX1)',
    r.totalItems === 1 && arr(r.etudiants)[0].numeroEtudiant === "AB_1",
    r,
  );
  r = await list({ recherche: "%" });
  check(
    'LIKE wildcard "%" is escaped (matches nothing)',
    r.totalItems === 0,
    r,
  );
  r = await list({ recherche: "'; DROP TABLE etudiants; --" });
  check(
    "SQL-injection-style search is inert",
    r.success && r.totalItems === 0 && (await count()) === totalAll,
    r,
  );
  for (const o of [
    { niveau: "Z" },
    { filiere: "constructor" },
    { specialite: "nope" },
    { recherche: "A".repeat(31) },
  ]) {
    const x = await list(o);
    check(
      `invalid filter ${JSON.stringify(o).slice(0, 40)} -> DONNEES_INVALIDES`,
      x.code === "DONNEES_INVALIDES",
      x,
    );
  }
  r = await list({ filiere: "MPGE", niveau: "1" });
  check(
    "valid but empty combination -> success with empty list",
    r.success &&
      r.totalItems === 0 &&
      r.totalPages === 0 &&
      arr(r.etudiants).length === 0,
    r,
  );
  for (const [n, j] of [
    ["student", ETU],
    ["teacher", ENS],
  ]) {
    const x = await list({}, j);
    check(`${n} cannot list`, x.code === "NON_AUTORISE" && !x.etudiants, x);
  }
  r = await list({ limit: 1 });
  check(
    "single-item page returns etudiants parseable as 1 element",
    arr(r.etudiants).length === 1,
    r.etudiants,
  );
  console.log(
    "   (info) single-item `etudiants` is returned by node-soap client as:",
    Array.isArray(r.etudiants) ? "array" : typeof r.etudiants,
  );

  // ---------- Auth unavailable ----------
  section("Authentication Service unavailable -> fail closed");
  await edb.query("TRUNCATE TABLE etudiants");
  await edb.query(
    "INSERT INTO etudiants VALUES (3,'N-3','1','SI',$1,'2025-09-01',true,now(),now())",
    [filieres[0][1]],
  );
  await L.stop("auth");
  const ops = [
    ["creerEtudiant", good],
    ["obtenirEtudiant", { idUtilisateur: etu }],
    ["listerEtudiants", {}],
    ["modifierEtudiant", { idUtilisateur: etu, niveau: "2" }],
    ["supprimerEtudiant", { idUtilisateur: etu }],
    ["verifierExistenceEtudiant", { idUtilisateur: etu }],
  ];
  for (const [op, a] of ops) {
    const x = await call(c, op, { jeton: ADMIN, ...a });
    check(
      `auth DOWN: ${op} -> ERREUR, no data`,
      x.success === false && x.code === "ERREUR" && !x.etudiant && !x.etudiants,
      x,
    );
  }
  check(
    "auth DOWN: nothing modified",
    (await row(etu)).actif === true &&
      (await row(etu)).niveau === "1" &&
      (await count()) === 1,
  );
  await L.stop("etu");
  L.start("etu", L.E, { PORT: "3006" });
  await L.waitPort(3006, "/health");
  const c2 = await L.client("http://localhost:3006/soap/etudiants?wsdl");
  let x = await call(c2, "listerEtudiants", { jeton: ADMIN });
  check(
    "etudiants started while auth down: first call -> ERREUR (not crash)",
    x.code === "ERREUR" && x.success === false,
    x,
  );
  L.start("auth", L.A, { PORT: "3002" });
  check("auth back up", await L.waitPort(3002, "/soap/auth?wsdl"));
  x = await call(c2, "listerEtudiants", { jeton: ADMIN });
  check(
    "service recovers automatically once auth is back",
    x.success === true && x.totalItems === 1,
    x,
  );

  await edb.end();
  await adb.end();
  await L.stopAll();
  process.exit(L.summary() ? 1 : 0);
})().catch(async (e) => {
  console.error("HARNESS ERROR", e);
  await L.stopAll();
  process.exit(2);
});
