/**
 * Tests fonctionnels — Mot de passe oublié EduTruck
 * ====================================================
 *
 * Usage :
 *   node testPasswordReset.js                  # tests automatiques (sans token réel)
 *   TOKEN=<valeur> node testPasswordReset.js    # tests complet avec token reçu par email
 *
 * Prérequis :
 *   1. Service d'authentification démarré (npm start dans authentication-service)
 *   2. .env configuré (SMTP, APP_URL, DB)
 *   3. Compte de test créé : npm run db:seed:test-reset
 *
 * N'utilise QUE le compte test-reset@edutruck.tn. Ne touche à aucun autre compte.
 */
require("dotenv").config();

const SOAP_URL =
  process.env.SOAP_URL || "http://localhost:3002/soap/auth";
const NS = "http://example.com/authentication";

const TEST_EMAIL = "test-reset@edutruck.tn";
const TEST_OLD_PASSWORD = "TestReset123456";
const TEST_NEW_PASSWORD = "NouveauMdp456!";

let passed = 0;
let failed = 0;

function pass(name) {
  console.log("  PASS  " + name);
  passed++;
}
function fail(name) {
  console.log("  FAIL  " + name);
  failed++;
}

// Client SOAP minimal (pas de dépendance externe)
async function soapCall(op, fields) {
  const esc = (s = "") =>
    String(s).replace(
      /[<>&"']/g,
      (c) =>
        ({
          "<": "&lt;",
          ">": "&gt;",
          "&": "&amp;",
          '"': "&quot;",
          "'": "&apos;",
        })[c],
    );

  const body = Object.entries(fields)
    .map(([k, v]) => `<${k}>${esc(v)}</${k}>`)
    .join("");

  const envelope =
    `<?xml version="1.0" encoding="utf-8"?>` +
    `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tns="${NS}">` +
    `<soap:Body><${op} xmlns="${NS}">${body}</${op}></soap:Body>` +
    `</soap:Envelope>`;

  const res = await fetch(SOAP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      SOAPAction: `"${op}"`,
    },
    body: envelope,
  });

  const text = await res.text();
  const succes =
    /<succes[^>]*>(.*?)<\/succes>/.exec(text)?.[1]?.trim() || "";
  const message =
    /<message[^>]*>(.*?)<\/message>/.exec(text)?.[1]?.trim() || "";
  return { status: res.status, text, succes, message };
}

(async () => {
  console.log("\n========================================");
  console.log(" Tests : Mot de passe oublié EduTruck");
  console.log("========================================\n");

  // 1. Demande avec email existant
  console.log("[1] Demande de réinitialisation — email existant");
  try {
    const r = await soapCall("motDePasseOublie", { email: TEST_EMAIL });
    if (r.status === 200) pass("HTTP 200");
    else fail("HTTP 200 (reçu " + r.status + ")");
    if (r.succes === "true") pass("succes=true");
    else fail("succes=true (reçu " + r.succes + ")");
    if (/email de réinitialisation/i.test(r.message))
      pass("message générique présent");
    else fail("message générique présent (reçu : " + r.message + ")");
  } catch (e) {
    fail("requête aboutie (" + e.message + ")");
  }

  // 2. Demande avec email inexistant — doit donner la MÊME réponse
  console.log("\n[2] Demande — email inexistant (anti-énumération)");
  try {
    const r1 = await soapCall("motDePasseOublie", { email: TEST_EMAIL });
    const r2 = await soapCall("motDePasseOublie", {
      email: "inexistant-" + Date.now() + "@edutruck.tn",
    });
    if (r2.succes === "true") pass("succes=true pour email inexistant");
    else fail("succes=true pour email inexistant");
    if (r1.message === r2.message)
      pass("réponse identique (anti-énumération)");
    else fail("réponse identique (anti-énumération)");
  } catch (e) {
    fail("requête aboutie (" + e.message + ")");
  }

  // 3. Token invalide (mauvais format)
  console.log("\n[3] Réinitialisation — token invalide");
  try {
    const r = await soapCall("reinitialiserMotDePasse", {
      jeton: "ceci-nest-pas-un-token-valide",
      nouveauMdp: TEST_NEW_PASSWORD,
    });
    if (r.succes === "false") pass("succes=false");
    else fail("succes=false");
    if (/invalide|expir/i.test(r.message))
      pass("message invalide/expiré");
    else fail("message invalide/expiré (reçu : " + r.message + ")");
  } catch (e) {
    fail("requête aboutie (" + e.message + ")");
  }

  // 4. Token au bon format mais inconnu
  console.log("\n[4] Token au bon format mais inconnu");
  try {
    const r = await soapCall("reinitialiserMotDePasse", {
      jeton: "a".repeat(64),
      nouveauMdp: TEST_NEW_PASSWORD,
    });
    if (r.succes === "false") pass("succes=false");
    else fail("succes=false");
  } catch (e) {
    fail("requête aboutie (" + e.message + ")");
  }

  // 5. Mot de passe trop court
  console.log("\n[5] Nouveau mot de passe trop court (< 8)");
  try {
    const r = await soapCall("reinitialiserMotDePasse", {
      jeton: "a".repeat(64),
      nouveauMdp: "court",
    });
    if (r.succes === "false") pass("succes=false");
    else fail("succes=false");
    if (/8 caract/i.test(r.message))
      pass("message ≥ 8 caractères");
    else fail("message ≥ 8 caractères (reçu : " + r.message + ")");
  } catch (e) {
    fail("requête aboutie (" + e.message + ")");
  }

  // 6-10 : Tests avec un VRAI token reçu par email
  const realToken = process.env.TOKEN;

  if (realToken && /^[a-f0-9]{64}$/.test(realToken)) {
    console.log("\n[6] Réinitialisation réussie — token réel");
    try {
      const r = await soapCall("reinitialiserMotDePasse", {
        jeton: realToken,
        nouveauMdp: TEST_NEW_PASSWORD,
      });
      if (r.succes === "true") pass("succes=true");
      else fail("succes=true (reçu " + r.succes + " : " + r.message + ")");
    } catch (e) {
      fail("requête aboutie (" + e.message + ")");
    }

    console.log("\n[7] Connexion avec le nouveau mot de passe");
    try {
      const r = await soapCall("seConnecter", {
        identifiant: TEST_EMAIL,
        motDePasse: TEST_NEW_PASSWORD,
      });
      if (r.succes === "true") pass("succes=true");
      else fail("succes=true (reçu " + r.succes + " : " + r.message + ")");
    } catch (e) {
      fail("requête aboutie (" + e.message + ")");
    }

    console.log("\n[8] Refus de l'ancien mot de passe");
    try {
      const r = await soapCall("seConnecter", {
        identifiant: TEST_EMAIL,
        motDePasse: TEST_OLD_PASSWORD,
      });
      if (r.succes === "false") pass("succes=false");
      else fail("succes=false");
    } catch (e) {
      fail("requête aboutie (" + e.message + ")");
    }

    console.log("\n[9] Réutilisation du token (usage unique)");
    try {
      const r = await soapCall("reinitialiserMotDePasse", {
        jeton: realToken,
        nouveauMdp: "AutreMdp789!",
      });
      if (r.succes === "false") pass("succes=false (token utilisé)");
      else fail("succes=false (token utilisé)");
    } catch (e) {
      fail("requête aboutie (" + e.message + ")");
    }
  } else {
    console.log("\n[6-9] Tests avec token réel — SAUTÉS");
    console.log("  Pour exécuter ces tests :");
    console.log("  1. Vérifie la boîte mail de " + TEST_EMAIL);
    console.log("  2. Copie la valeur du paramètre ?jeton=... du lien reçu");
    console.log("  3. Relance : TOKEN=<valeur> node testPasswordReset.js");
  }

  // 10. Vérifier que Login/Register existants fonctionnent toujours
  console.log("\n[10] Vérification : Login fonctionne toujours");
  try {
    const r = await soapCall("seConnecter", {
      identifiant: TEST_EMAIL,
      motDePasse: process.env.TOKEN ? TEST_NEW_PASSWORD : TEST_OLD_PASSWORD,
    });
    if (r.status === 200) pass("HTTP 200 (service opérationnel)");
    else fail("HTTP 200");
  } catch (e) {
    fail("requête aboutie (" + e.message + ")");
  }

  console.log("\n========================================");
  console.log(` Résultat : ${passed} passés, ${failed} échoués`);
  console.log("========================================\n");
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => {
  console.error("Erreur de test :", e.message);
  process.exit(1);
});
