const L = require("../shared/lib");
const fs = require("fs");
const http = require("http");
const { check, section, call } = L;
(async () => {
  const edb = L.pg("etudiants_test_db");
  await edb.connect();
  await edb.query("TRUNCATE TABLE etudiants");
  const count = async () =>
    Number((await edb.query("select count(*) from etudiants")).rows[0].count);
  const row = async (id) =>
    (await edb.query('select * from etudiants where "idUtilisateur"=$1', [id]))
      .rows[0];

  // ---- fake Authentication Service ----
  let ident = null,
    verif = null; // behaviours: object | 'FAULT' | {delay,...}
  const wsdl = fs.readFileSync(L.A + "/src/soap/authentification.wsdl", "utf8");
  const server = http.createServer();
  const reply = (spec, cb) => {
    if (spec === "FAULT")
      throw { Fault: { faultcode: "Server", faultstring: "boom" } };
    if (spec && spec.__delay)
      return setTimeout(() => cb(null, spec.value), spec.__delay);
    cb(null, spec);
  };
  L.soap.listen(
    server,
    "/soap/auth",
    {
      AuthentificationService: {
        AuthentificationPort: {
          identifierUtilisateur: (args, cb) => reply(ident, cb),
          verifierEtudiant: (args, cb) => reply(verif, cb),
        },
      },
    },
    wsdl,
  );
  await new Promise((r) => server.listen(3012, r));

  L.start("etu", L.E, {
    PORT: "3016",
    AUTH_WSDL_URL: "http://localhost:3012/soap/auth?wsdl",
    AUTH_TIMEOUT_MS: "1000",
  });
  check(
    "etudiants (pointing at FAKE auth) up",
    await L.waitPort(3016, "/health"),
  );
  const c = await L.soap.createClientAsync(
    "http://localhost:3016/soap/etudiants?wsdl",
    {},
    "http://localhost:3016/soap/etudiants",
  );
  const T = "any-token";
  const GLSI = "Génie Logiciel et Systèmes d'Information (GLSI)";
  const create = (id = 3, n = "FC-" + Math.random().toString(36).slice(2, 7)) =>
    call(c, "creerEtudiant", {
      jeton: T,
      idUtilisateur: id,
      numeroEtudiant: n,
      niveau: "1",
      filiere: "SI",
      specialite: GLSI,
      dateInscription: "2025-09-15",
    });
  const okAdmin = {
    idUtilisateur: 1,
    role: "admin",
    actif: true,
    succes: true,
    message: "ok",
    code: "OK",
  };

  section("Control: well-formed responses work");
  ident = okAdmin;
  verif = { succes: true, message: "ok", code: "OK" };
  let r = await create(3, "CTRL-1");
  check(
    "control: valid admin + valid student -> created",
    r.success === true && !!(await row(3)),
    r,
  );
  await edb.query("TRUNCATE TABLE etudiants");
  ident = { ...okAdmin, role: "etudiant", idUtilisateur: 3 };
  r = await create(3, "CTRL-2");
  check(
    "control: student role cannot create",
    r.code === "NON_AUTORISE" && (await count()) === 0,
    r,
  );

  section(
    "identifierUtilisateur: malformed / inconsistent responses -> ERREUR (never granted)",
  );
  const badIdent = {
    'unknown role "superuser"': { ...okAdmin, role: "superuser" },
    "role missing": {
      idUtilisateur: 1,
      actif: true,
      succes: true,
      message: "ok",
      code: "OK",
    },
    "succes=true but actif=false": { ...okAdmin, actif: false },
    "succes=true but code INACTIF": { ...okAdmin, code: "INACTIF" },
    "succes=true but code NON_AUTORISE": { ...okAdmin, code: "NON_AUTORISE" },
    "succes=false but code OK": { ...okAdmin, succes: false },
    "idUtilisateur missing": {
      role: "admin",
      actif: true,
      succes: true,
      message: "ok",
      code: "OK",
    },
    "idUtilisateur = 0": { ...okAdmin, idUtilisateur: 0 },
    'unknown code "WEIRD"': { ...okAdmin, code: "WEIRD" },
    "code missing": {
      idUtilisateur: 1,
      role: "admin",
      actif: true,
      succes: true,
      message: "ok",
    },
    "succes missing": {
      idUtilisateur: 1,
      role: "admin",
      actif: true,
      message: "ok",
      code: "OK",
    },
    "code ERREUR": { succes: false, message: "db down", code: "ERREUR" },
    "SOAP fault": "FAULT",
    "slower than AUTH_TIMEOUT_MS (1s)": { __delay: 2500, value: okAdmin },
  };
  verif = { succes: true, message: "ok", code: "OK" };
  for (const [name, spec] of Object.entries(badIdent)) {
    ident = spec;
    const before = await count();
    r = await create(3, "FC-" + Object.keys(badIdent).indexOf(name));
    check(
      `ident ${name} -> ERREUR, nothing created`,
      r.success === false &&
        r.code === "ERREUR" &&
        (await count()) === before &&
        !r.etudiant,
      r,
    );
  }
  ident = { succes: false, message: "x", code: "NON_AUTORISE" };
  r = await create();
  check("ident NON_AUTORISE -> NON_AUTORISE", r.code === "NON_AUTORISE", r);
  ident = { succes: false, message: "x", code: "INTROUVABLE" };
  r = await create();
  check(
    "ident INTROUVABLE -> NON_AUTORISE (no account enumeration)",
    r.code === "NON_AUTORISE",
    r,
  );
  ident = {
    idUtilisateur: 1,
    role: "admin",
    actif: false,
    succes: false,
    message: "off",
    code: "INACTIF",
  };
  r = await create();
  check("ident INACTIF -> INACTIF", r.code === "INACTIF", r);

  section(
    "verifierEtudiant: malformed / inconsistent responses never allow creation",
  );
  ident = okAdmin;
  const badVerif = {
    "succes=true but code INACTIF": {
      succes: true,
      message: "m",
      code: "INACTIF",
    },
    "succes=true but code INTROUVABLE": {
      succes: true,
      message: "m",
      code: "INTROUVABLE",
    },
    "succes=false but code OK": { succes: false, message: "m", code: "OK" },
    "code missing": { succes: true, message: "m" },
    "succes missing": { message: "m", code: "OK" },
    "unknown code": { succes: true, message: "m", code: "MAYBE" },
    "code ERREUR": { succes: false, message: "m", code: "ERREUR" },
    "SOAP fault": "FAULT",
    timeout: {
      __delay: 2500,
      value: { succes: true, message: "m", code: "OK" },
    },
  };
  for (const [name, spec] of Object.entries(badVerif)) {
    verif = spec;
    r = await create(3, "FV-" + Object.keys(badVerif).indexOf(name));
    check(
      `verif ${name} -> ERREUR, nothing created`,
      r.success === false && r.code === "ERREUR" && (await count()) === 0,
      r,
    );
  }
  verif = { succes: false, message: "m", code: "NON_AUTORISE" };
  r = await create();
  check(
    "verif NON_AUTORISE -> NON_AUTORISE",
    r.code === "NON_AUTORISE" && (await count()) === 0,
    r,
  );
  verif = { succes: false, message: "m", code: "DONNEES_INVALIDES" };
  r = await create();
  check(
    "verif DONNEES_INVALIDES -> DONNEES_INVALIDES",
    r.code === "DONNEES_INVALIDES" && (await count()) === 0,
    r,
  );

  section("Reactivation also fails closed");
  await edb.query(
    "INSERT INTO etudiants VALUES (3,'RX-1','1','SI',$1,'2025-09-01',false,now(),now())",
    [GLSI],
  );
  for (const [name, spec] of Object.entries(badVerif)) {
    verif = spec;
    r = await call(c, "modifierEtudiant", {
      jeton: T,
      idUtilisateur: 3,
      reactiver: true,
      niveau: "2",
    });
    const x = await row(3);
    check(
      `reactivation with verif ${name}: stays inactive & unchanged`,
      r.success === false && x.actif === false && x.niveau === "1",
      r,
    );
  }
  verif = { succes: true, message: "ok", code: "OK" };
  r = await call(c, "modifierEtudiant", {
    jeton: T,
    idUtilisateur: 3,
    reactiver: true,
  });
  check(
    "control: reactivation succeeds with valid verification",
    r.success && (await row(3)).actif === true,
    r,
  );

  await edb.end();
  server.close();
  await L.stopAll();
  process.exit(L.summary() ? 1 : 0);
})().catch(async (e) => {
  console.error("HARNESS ERROR", e);
  await L.stopAll();
  process.exit(2);
});
