SANDBOX-ONLY TEST HARNESS (reference for what was executed)
- Paths (/home/claude/EduTruck) and credentials (postgres/testpass) are hard-coded for the sandbox.
- seed-auth.js and the e2e scripts TRUNCATE tables in authentication_db / etudiants_db.
  NEVER point them at real databases.
- Scripts: test-auth.js, test-model.js, test-e2e.js, test-failclosed.js, test-race.js (+ lib.js, seed-auth.js)
