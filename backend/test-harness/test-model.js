process.chdir('/home/claude/EduTruck/etudiants-service');
require('/home/claude/EduTruck/etudiants-service/node_modules/dotenv').config({ path: '/home/claude/EduTruck/etudiants-service/.env' });
const sequelize = require('/home/claude/EduTruck/etudiants-service/src/config/config');
const { Etudiant } = require('/home/claude/EduTruck/etudiants-service/src/models');
const { FILIERES, NIVEAUX } = require('/home/claude/EduTruck/etudiants-service/src/config/classes');
let pass = 0, fail = 0;
const check = (n, c, x) => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${c ? '' : '  -> ' + JSON.stringify(x)}`); };
const base = { numeroEtudiant: 'N1', niveau: '1', filiere: 'SI', specialite: FILIERES.SI.specialites[0], dateInscription: '2025-09-15' };
let nextId = 1000;
const tryCreate = async (over) => { try { return { e: await Etudiant.create({ idUtilisateur: nextId++, ...base, ...over }) }; } catch (err) { return { err }; } };
const msg = (r) => r.err ? (r.err.errors ? r.err.errors.map(e => e.message).join(' | ') : r.err.message) : '';
(async () => {
  await sequelize.authenticate();
  await sequelize.query('TRUNCATE TABLE etudiants');     // sandbox DB only
  check('no defaultScope configured', Object.keys(Etudiant.options.defaultScope || {}).length === 0);
  check('idUtilisateur not autoIncrement', !Etudiant.rawAttributes.idUtilisateur.autoIncrement);

  // every valid combination from classes.js is accepted
  let n = 0, bad = [];
  for (const [fil, cfg] of Object.entries(FILIERES)) for (const niv of cfg.niveaux) for (const sp of cfg.specialites) {
    const r = await tryCreate({ numeroEtudiant: `V-${n++}`, niveau: niv, filiere: fil, specialite: sp });
    if (r.err) bad.push([fil, niv, sp, msg(r)]);
  }
  check(`all ${n} valid niveau+filiere+specialite combinations accepted`, bad.length === 0, bad);

  // invalid combinations
  const inv = async (name, over) => { const r = await tryCreate({ numeroEtudiant: 'X' + nextId, ...over }); check(name, !!r.err && r.err.name === 'SequelizeValidationError', msg(r) || 'accepted!'); };
  await inv('SI + niveau M rejected', { niveau: 'M' });
  await inv('MPGM + niveau 1 rejected', { filiere: 'MPGM', niveau: '1', specialite: FILIERES.MPGM.specialites[0] });
  await inv('SI + specialite of TIC rejected', { specialite: 'Télécommunications' });
  await inv('EEA + specialite of MRNE rejected', { filiere: 'EEA', specialite: 'Nanomatériaux' });
  await inv('niveau 4 rejected', { niveau: '4' });
  await inv('unknown filiere rejected', { filiere: 'XYZ' });
  await inv('filiere "constructor" rejected (prototype key)', { filiere: 'constructor' });
  await inv('filiere "__proto__" rejected', { filiere: '__proto__' });
  await inv('filiere "toString" rejected', { filiere: 'toString' });
  await inv('lowercase filiere "si" rejected', { filiere: 'si' });
  await inv('empty specialite rejected', { specialite: '' });
  await inv('null niveau rejected', { niveau: null });

  // numeroEtudiant
  await inv('numero empty rejected', { numeroEtudiant: '' });
  await inv('numero whitespace-only rejected', { numeroEtudiant: '    ' });
  await inv('numero 31 chars rejected', { numeroEtudiant: 'A'.repeat(31) });
  await inv('numero with space inside rejected', { numeroEtudiant: 'AB 123' });
  await inv('numero with # rejected', { numeroEtudiant: 'AB#1' });
  await inv('numero with accent rejected', { numeroEtudiant: 'été1' });
  await inv('numero with dot rejected', { numeroEtudiant: 'A.1' });
  await inv('numero null rejected', { numeroEtudiant: null });
  let r = await tryCreate({ numeroEtudiant: 'A'.repeat(30) });
  check('numero exactly 30 chars accepted', !!r.e, msg(r));
  r = await tryCreate({ numeroEtudiant: 'ISI-2024/001_a' });
  check('numero with - / _ letters digits accepted', !!r.e, msg(r));
  r = await tryCreate({ numeroEtudiant: '   TRIM-ME  ' });
  check('numero trimmed before storing', !!r.e && r.e.numeroEtudiant === 'TRIM-ME', r.e && r.e.numeroEtudiant);
  r = await tryCreate({ numeroEtudiant: 'TRIM-ME' });
  check('duplicate numero (after trim) rejected by unique constraint', !!r.err && r.err.name === 'SequelizeUniqueConstraintError', msg(r));
  r = await Etudiant.create({ idUtilisateur: 1000, ...base, numeroEtudiant: 'DUPID' }).catch(e => ({ err: e }));
  check('duplicate idUtilisateur rejected', !!r.err && r.err.name === 'SequelizeUniqueConstraintError', msg(r));

  // dates
  await inv('date 2026-02-30 rejected', { dateInscription: '2026-02-30' });
  await inv('date 2025-02-29 (non-leap) rejected', { dateInscription: '2025-02-29' });
  await inv('date month 13 rejected', { dateInscription: '2025-13-01' });
  await inv('date garbage rejected', { dateInscription: 'not-a-date' });
  await inv('future date (2099) rejected', { dateInscription: '2099-01-01' });
  const tomorrow = new Date(Date.now() + 864e5), pad = x => String(x).padStart(2, '0');
  await inv('tomorrow rejected', { dateInscription: `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}` });
  await inv('null date rejected', { dateInscription: null });
  const t = new Date();
  r = await tryCreate({ numeroEtudiant: 'TODAY', dateInscription: `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}` });
  check('today accepted', !!r.e, msg(r));
  r = await tryCreate({ numeroEtudiant: 'LEAP', dateInscription: '2024-02-29' });
  check('leap day 2024-02-29 accepted', !!r.e, msg(r));
  check('dateInscription read back as YYYY-MM-DD string', r.e && (await Etudiant.findByPk(r.e.idUtilisateur)).dateInscription === '2024-02-29', r.e && r.e.dateInscription);

  // defaults / required
  r = await Etudiant.create({ ...base, numeroEtudiant: 'NOID' }).catch(e => ({ err: e }));
  check('missing idUtilisateur rejected (no auto-increment)', !!r.err, 'accepted');
  r = await tryCreate({ numeroEtudiant: 'DEF' });
  check('actif defaults to true', r.e && r.e.actif === true, r.e && r.e.actif);

  // update via load -> assign -> save()
  r = await tryCreate({ numeroEtudiant: 'UPD' });
  let e = await Etudiant.findByPk(r.e.idUtilisateur);
  e.niveau = 'M';
  let saveErr; try { await e.save(); } catch (x) { saveErr = x; }
  check('save(): SI + niveau M rejected on update', saveErr && saveErr.name === 'SequelizeValidationError', saveErr && saveErr.message);
  e = await Etudiant.findByPk(r.e.idUtilisateur);
  check('rejected update not persisted', e.niveau === '1', e.niveau);
  e.niveau = '2'; await e.save();
  check('save(): valid update (niveau 1 -> 2) persisted', (await Etudiant.findByPk(r.e.idUtilisateur)).niveau === '2');
  e.set({ filiere: 'EEA', specialite: 'Automatique' }); await e.save();
  e = await Etudiant.findByPk(r.e.idUtilisateur);
  check('save(): filiere+specialite changed together', e.filiere === 'EEA' && e.specialite === 'Automatique', e.toJSON());

  // inactive visible without scope
  e.actif = false; await e.save();
  check('inactive record still found by findByPk (no hidden scope)', !!(await Etudiant.findByPk(e.idUtilisateur)));
  console.log(`\n${pass} passed, ${fail} failed`);
  await sequelize.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('HARNESS ERROR', e); process.exit(2); });
