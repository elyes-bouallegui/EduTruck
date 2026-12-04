// Sandbox-only: creates test users in the SANDBOX authentication_db
process.chdir('/home/claude/EduTruck/authentication-service');
const { sequelize } = require('/home/claude/EduTruck/authentication-service/src/config/config');
const U = require('/home/claude/EduTruck/authentication-service/src/models/Utilisateur');
(async () => {
  await sequelize.sync();
  await sequelize.query('TRUNCATE TABLE utilisateurs RESTART IDENTITY CASCADE');
  const mk = (n, role, actif = true) => U.create({ nomUtilisateur: `${n}@t.tn`, email: `${n}@t.tn`, motDePasse: 'x', role, actif, nom: n, prenom: n });
  const ids = {};
  ids.admin = (await mk('admin', 'admin')).idUtilisateur;            // 1
  ids.adminInactif = (await mk('admin2', 'admin', false)).idUtilisateur;
  ids.etu = (await mk('etu', 'etudiant')).idUtilisateur;
  ids.etu2 = (await mk('etu2', 'etudiant')).idUtilisateur;
  ids.etuInactif = (await mk('etuoff', 'etudiant', false)).idUtilisateur;
  ids.ens = (await mk('ens', 'enseignant')).idUtilisateur;
  ids.etu3 = (await mk('etu3', 'etudiant')).idUtilisateur;
  console.log(JSON.stringify(ids));
  await sequelize.close();
})().catch(e => { console.error(e); process.exit(1); });
