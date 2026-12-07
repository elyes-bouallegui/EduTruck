"use strict";

const { spawn, execSync } = require("child_process");
const http = require("http");
const path = require("path");
const fs = require("fs");

const E = path.resolve(__dirname, "..", "..", "backend", "etudiants-service");
const A = path.resolve(
  __dirname,
  "..",
  "..",
  "backend",
  "authentication-service",
);

const soap = require(path.join(E, "node_modules", "soap"));
const jwt = require(path.join(A, "node_modules", "jsonwebtoken"));
const { Client } = require(path.join(E, "node_modules", "pg"));

const SECRET = "test-secret-sandbox-only";

const TEST_DATABASES = Object.freeze({
  etudiants_test_db: E,
  authentication_test_db: A,
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
let fail = 0;
const failures = [];

const check = (name, cond, extra) => {
  cond ? pass++ : (fail++, failures.push(name));
  console.log(
    `${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  -> " + JSON.stringify(extra)}`,
  );
};

const section = (t) => console.log(`\n=== ${t} ===`);

const summary = () => {
  console.log(`\nTOTAL: ${pass} passed, ${fail} failed`);
  if (fail) console.log("FAILED:", failures);
  return fail;
};

const tok = (sub, role = "x", opts = {}) =>
  jwt.sign({ sub: String(sub), role }, SECRET, {
    expiresIn: "1h",
    ...opts,
  });

const procs = {};

const getTestDatabaseForService = (cwd) => {
  const resolved = path.resolve(cwd);

  if (resolved === E) return "etudiants_test_db";
  if (resolved === A) return "authentication_test_db";

  throw new Error(
    `Refus de démarrer un service hors des répertoires autorisés: ${resolved}`,
  );
};

const start = (name, cwd, env = {}) => {
  const database = getTestDatabaseForService(cwd);

  const p = spawn(process.execPath, ["server.js"], {
    cwd,
    env: {
      ...process.env,
      ...env,
      DB_NAME: database,
    },
  });

  let log = "";

  p.stdout.on("data", (d) => (log += d));
  p.stderr.on("data", (d) => (log += d));

  p.getLog = () => log;
  procs[name] = p;

  return p;
};

const stop = async (name) => {
  const p = procs[name];

  if (p && p.exitCode === null) {
    p.kill("SIGKILL");
    await sleep(300);
  }
};

const stopAll = async () => {
  for (const n of Object.keys(procs)) {
    await stop(n);
  }
};

const waitPort = async (port, route = "/", tries = 60) => {
  for (let i = 0; i < tries; i++) {
    const ok = await new Promise((res) => {
      const r = http.get({ port, path: route, host: "127.0.0.1" }, (x) => {
        x.resume();
        res(true);
      });

      r.on("error", () => res(false));

      r.setTimeout(500, () => {
        r.destroy();
        res(false);
      });
    });

    if (ok) return true;
    await sleep(250);
  }

  return false;
};

const httpGet = (port, route) =>
  new Promise((res, rej) => {
    http
      .get({ port, path: route, host: "127.0.0.1" }, (x) => {
        let b = "";
        x.on("data", (d) => (b += d));
        x.on("end", () => res({ status: x.statusCode, body: b }));
      })
      .on("error", rej);
  });

const pg = (db) => {
  if (!Object.prototype.hasOwnProperty.call(TEST_DATABASES, db)) {
    throw new Error(
      `SECURITY: accès PostgreSQL refusé à la base "${db}". ` +
        "Seules les bases de test sont autorisées.",
    );
  }

  const serviceRoot = TEST_DATABASES[db];
  const envPath = path.join(serviceRoot, ".env");

  if (!fs.existsSync(envPath)) {
    throw new Error(`Fichier de configuration introuvable: ${envPath}`);
  }

  const dotenv = require(path.join(serviceRoot, "node_modules", "dotenv"));
  const config = dotenv.parse(fs.readFileSync(envPath));

  if (!config.DB_HOST || !config.DB_USER || config.DB_PASSWORD === undefined) {
    throw new Error(
      `Configuration PostgreSQL incomplète pour la base de test "${db}".`,
    );
  }

  return new Client({
    host: config.DB_HOST,
    port: Number(config.DB_PORT || 5432),
    user: config.DB_USER,
    password: config.DB_PASSWORD,
    database: db,
  });
};

const client = (url) => soap.createClientAsync(url);

const call = async (c, op, args) => (await c[`${op}Async`](args))[0];

const arr = (x) =>
  x === undefined || x === null ? [] : Array.isArray(x) ? x : [x];

module.exports = {
  E,
  A,
  soap,
  jwt,
  SECRET,
  sleep,
  check,
  section,
  summary,
  tok,
  start,
  stop,
  stopAll,
  waitPort,
  httpGet,
  pg,
  client,
  call,
  arr,
  execSync,
  procs,
};
