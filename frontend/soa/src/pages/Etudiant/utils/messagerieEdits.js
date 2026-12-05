// src/pages/Etudiant/utils/messagerieEdits.js
// Suppressions et modifications faites par l'étudiant, gardées sur l'appareil (localStorage)
// et appliquées par-dessus les conversations renvoyées par messagerieData.js.
// Quand un backend existera, ces fonctions deviendront des appels API.

const KEY = "messagerie_edits_v1";
const VIDE = { clearedAt: {}, deleted: {}, edited: {} };

const cle = (convId, msgId) => `${convId}:${msgId}`;

export function lireEdits() {
  try {
    return { ...VIDE, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return { ...VIDE };
  }
}

function ecrire(ov) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ov));
  } catch {
    /* stockage plein ou bloqué : les changements restent valables pour la session */
  }
  return ov;
}

/** Supprime tout l'historique avec un enseignant (il reste dans la liste). */
export const viderConversation = (ov, convId) =>
  ecrire({ ...ov, clearedAt: { ...ov.clearedAt, [convId]: Date.now() } });

/** Retire un message de la messagerie de l'étudiant. */
export const retirerMessage = (ov, convId, msgId) =>
  ecrire({ ...ov, deleted: { ...ov.deleted, [cle(convId, msgId)]: true } });

/** Remplace le texte d'un message de l'étudiant. */
export const modifierMessage = (ov, convId, msgId, texte) =>
  ecrire({
    ...ov,
    edited: { ...ov.edited, [cle(convId, msgId)]: { texte, le: Date.now() } },
  });

/** Applique suppressions et modifications aux conversations. */
export function appliquerEdits(convs, ov) {
  return convs.map((c) => {
    const id = c.enseignant.id;
    const coupure = ov.clearedAt[id] || 0;
    const messages = (c.messages || [])
      .filter((m) => !(coupure && new Date(m.date).getTime() <= coupure))
      .filter((m) => !ov.deleted[cle(id, m.id)])
      .map((m) => {
        const e = ov.edited[cle(id, m.id)];
        return e ? { ...m, texte: e.texte, modifie: true } : m;
      });
    return { ...c, messages };
  });
}