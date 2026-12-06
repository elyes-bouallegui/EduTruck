const nodemailer = require("nodemailer");

// ========================
// CONFIGURATION SMTP
// ========================

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  if (
    !process.env.SMTP_HOST ||
    !process.env.SMTP_PORT ||
    !process.env.SMTP_USER ||
    !process.env.SMTP_PASS
  ) {
    throw new Error(
      "Configuration SMTP incomplète. Vérifiez SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS dans .env",
    );
  }

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    // Port 465 = SSL direct, autres ports (587, 2525) = STARTTLS
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return transporter;
}

const FROM_NAME = process.env.SMTP_FROM_NAME || "EduTruck";
// Gmail : si SMTP_FROM_EMAIL n'est pas un alias vérifié dans le compte Gmail,
// Gmail réécrira l'expéditeur avec l'adresse authentifiée (SMTP_USER).
// Pour utiliser no-reply@edutruck.tn comme expéditeur réel, vérifier l'alias
// dans Gmail : Paramètres → Comptes → « Envoyer en tant que ».
const FROM_EMAIL =
  process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || "no-reply@edutruck.tn";

// ========================
// EMAIL DE RÉINITIALISATION
// ========================

/**
 * Envoie l'email de réinitialisation du mot de passe avec l'identité EduTruck.
 * @param {string} toEmail - adresse email du destinataire
 * @param {string} resetUrl - URL complète avec le token (/reset-password?jeton=...)
 * @param {string} nomAffiche - nom affiché de l'utilisateur (prénom + nom ou username)
 * @returns {Promise<boolean>} true si l'email a été envoyé
 * @throws Error si la configuration SMTP est invalide ou l'envoi échoue
 */
async function envoyerEmailReinitialisation(toEmail, resetUrl, nomAffiche) {
  const t = getTransporter();

  const sujet = "Réinitialise ton mot de passe EduTruck";

  const texte = `Bonjour ${nomAffiche || ""},

Tu as demandé à réinitialiser ton mot de passe EduTruck.

Clique sur le lien suivant pour choisir un nouveau mot de passe
(valide pendant ${process.env.RESET_TOKEN_EXPIRES_IN_MINUTES || 20} minutes) :

${resetUrl}

Si tu n'es pas à l'origine de cette demande, ignore cet email —
ton mot de passe restera inchangé.

— L'équipe EduTruck`;

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background:#f4f6fb;font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 6px 24px rgba(15,23,42,0.08);">
          <tr>
            <td style="background:linear-gradient(135deg,#1e40af,#2563eb);padding:24px 32px;">
              <div style="font-size:22px;font-weight:700;color:#ffffff;letter-spacing:0.5px;">
                Edu<span style="color:#fde047;">Truck</span>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 8px;font-size:20px;color:#0f172a;">Réinitialisation de ton mot de passe</h1>
              <p style="margin:0 0 16px;color:#475569;font-size:15px;line-height:1.6;">
                Bonjour <strong>${nomAffiche || ""}</strong>, nous avons reçu une demande de réinitialisation pour ton compte EduTruck.
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;">
                <tr>
                  <td align="center">
                    <a href="${resetUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 28px;border-radius:8px;">Réinitialiser mon mot de passe</a>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 8px;color:#64748b;font-size:13px;line-height:1.6;">
                Ou copie ce lien dans ton navigateur :
              </p>
              <p style="margin:0 0 24px;word-break:break-all;color:#2563eb;font-size:13px;">
                ${resetUrl}
              </p>

              <p style="margin:0 0 8px;color:#dc2626;font-size:13px;font-weight:600;">
                Ce lien expire dans ${process.env.RESET_TOKEN_EXPIRES_IN_MINUTES || 20} minutes.
              </p>
              <p style="margin:0;color:#94a3b8;font-size:13px;line-height:1.6;">
                Si tu n'es pas à l'origine de cette demande, tu peux ignorer cet email — ton mot de passe restera inchangé.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;padding:16px 32px;border-top:1px solid #e2e8f0;">
              <p style="margin:0;color:#94a3b8;font-size:12px;text-align:center;">
                EduTruck — Message automatique, merci de ne pas répondre.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const info = await t.sendMail({
    from: `"${FROM_NAME}" <${FROM_EMAIL}>`,
    to: toEmail,
    subject: sujet,
    text: texte,
    html,
    replyTo: FROM_EMAIL,
  });

  return Boolean(info && info.messageId);
}

module.exports = { envoyerEmailReinitialisation, getTransporter };
