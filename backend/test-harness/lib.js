const { spawn, execSync } = require('child_process');
const http = require('http');
const E = '/home/claude/EduTruck/etudiants-service';
const A = '/home/claude/EduTruck/authentication-service';
const soap = require(`${E}/node_modules/soap`);
const jwt = require(`${A}/node_modules/jsonwebtoken`);
const { Client } = require(`${E}/node_modules/pg`);
const SECRET = 'test-secret-sandbox-only';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0; const failures = [];
const check = (name, cond, extra) => {
  cond ? pass++ : (fail++, failures.push(name));
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  -> ' + JSON.stringify(extra)}`);
};
const section = (t) => console.log(`\n=== ${t} ===`);
const summary = () => { console.log(`\nTOTAL: ${pass} passed, ${fail} failed`); if (fail) console.log('FAILED:', failures); return fail; };
const tok = (sub, role = 'x', opts = {}) => jwt.sign({ sub: String(sub), role }, SECRET, { expiresIn: '1h', ...opts });
const procs = {};
const start = (name, cwd, env = {}) => {
  const p = spawn('node', ['server.js'], { cwd, env: { ...process.env, ...env } });
  let log = ''; p.stdout.on('data', d => log += d); p.stderr.on('data', d => log += d);
  p.getLog = () => log; procs[name] = p; return p;
};
const stop = async (name) => { const p = procs[name]; if (p && p.exitCode === null) { p.kill('SIGKILL'); await sleep(300); } };
const stopAll = async () => { for (const n of Object.keys(procs)) await stop(n); };
const waitPort = async (port, path = '/', tries = 60) => {
  for (let i = 0; i < tries; i++) {
    const ok = await new Promise(res => { const r = http.get({ port, path, host: '127.0.0.1' }, x => { x.resume(); res(true); }); r.on('error', () => res(false)); r.setTimeout(500, () => { r.destroy(); res(false); }); });
    if (ok) return true; await sleep(250);
  }
  return false;
};
const httpGet = (port, path) => new Promise((res, rej) => http.get({ port, path, host: '127.0.0.1' }, x => { let b = ''; x.on('data', d => b += d); x.on('end', () => res({ status: x.statusCode, body: b })); }).on('error', rej));
const pg = (db) => { const c = new Client({ host: 'localhost', user: 'postgres', password: 'testpass', database: db }); return c; };
const client = (url) => soap.createClientAsync(url);
const call = async (c, op, args) => (await c[`${op}Async`](args))[0];
const arr = (x) => x === undefined || x === null ? [] : Array.isArray(x) ? x : [x];
module.exports = { E, A, soap, jwt, SECRET, sleep, check, section, summary, tok, start, stop, stopAll, waitPort, httpGet, pg, client, call, arr, execSync, procs };
