// Workflow de soumission / validation des notes — client SOAP (persistance backend).
//
// Remplace la gestion localStorage par des appels SOAP vers notes-service.
// L'API publique (STATUT, useSoumissions, envoyerSoumission, validerSoumission,
// refuserSoumission, bulletinsDe, moyenneGenerale, normTexte) est conservée
// pour que les pages existantes (ValidationsNotes, Bulletins, DonneesEnseignant)
// n'aient besoin que de changements minimes.
//
// Backend : statutValidation sur Evaluation = brouillon | soumis | valide | refuse.
//   - STATUT.ATTENTE  -> "soumis"   (en attente de décision admin)
//   - STATUT.VALIDE   -> "valide"
//   - STATUT.REFUSE   -> "refuse"

import { useEffect, useState, useCallback } from "react";
import {
  soumettreEvaluations as soumettreEvaluationsSoap,
  listerSoumissions as listerSoumissionsSoap,
  validerSoumission as validerSoumissionSoap,
  refuserSoumission as refuserSoumissionSoap,
  obtenirNotesParEtudiant,
} from "../../../clientNotes";
import { getIdUtilisateur } from "../../../clientEsb";

// Statuts exposés vers le reste du frontend (compatibilité avec l'ancien localStorage).
export const STATUT = { ATTENTE: "soumis", VALIDE: "valide", REFUSE: "refuse" };

// Map statut backend -> statut frontend (3 catégories pour l'admin).
const statutAffichage = (statutValidation) => {
  if (statutValidation === "valide") return STATUT.VALIDE;
  if (statutValidation === "refuse") return STATUT.REFUSE;
  // soumis (et brouillon par sécurité) = en attente
  return STATUT.ATTENTE;
};

export const normTexte = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\./g, "")
    .trim()
    .toLowerCase();

// ─── Transformation des données backend -> shape attendue par le frontend ───
//
// Le backend renvoie des évaluations individuelles (une par typeEvaluation).
// L'admin UI attend des "relevés" groupés par (matiere + groupe) avec tous les
// types (DS, TP, EXAMEN) dans une seule carte. On regroupe donc les évaluations
// par (matiereId + niveau + filiere + specialite + groupe) et on reconstruit
// les lignes (une par étudiant) avec une colonne par type.

const TYPE_LABEL = { DS: "DS", TP: "TP", EXAMEN: "Examen" };

const scaleTo20 = (valeur, bareme) =>
  bareme > 0 ? (Number(valeur) / Number(bareme)) * 20 : null;

// Moyenne d'une ligne (moyenne des notes présentes, sur 20).
const moyLigne = (notesSur20) => {
  const vals = Object.values(notesSur20).filter((v) => v !== null && !Number.isNaN(v));
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
};

const groupeKey = (e) =>
  `${e.matiereId}|${e.niveau || ""}|${e.filiere || ""}|${e.specialite || ""}|${e.groupe || ""}`;

const classeLabel = (e) =>
  `${e.filiere || ""}${e.niveau || ""}${e.specialite ? `-${e.specialite}` : ""}${e.groupe ? ` (${e.groupe})` : ""}`;

// Transforme la liste des évaluations backend en "soumissions" groupées
// (une par matière + groupe) au format attendu par ValidationsNotes.jsx.
const transformerSoumissions = (evaluations) => {
  const groupes = new Map();

  for (const ev of evaluations) {
    const key = groupeKey(ev);
    if (!groupes.has(key)) {
      groupes.set(key, {
        id: key,
        classe: classeLabel(ev),
        matiere: ev.titre ? ev.titre.replace(/^(DS|TP|Examen|EXAMEN)\s+/i, "") : `#${ev.matiereId}`,
        matiereId: ev.matiereId,
        coef: Number(ev.coefficient) || 1,
        types: [],
        lignesMap: new Map(), // etudiantId -> { nom, notes: {type: val20}, moy }
        enseignant: `Enseignant #${ev.enseignantId}`,
        enseignantId: ev.enseignantId,
        statut: statutAffichage(ev.statutValidation),
        statutBrut: ev.statutValidation,
        envoyeLe: ev.soumisLe || "",
        traiteLe: ev.traiteLe || "",
        motif: ev.motifRefus || "",
        evaluationIds: [],
        niveau: ev.niveau || "",
        filiere: ev.filiere || "",
        specialite: ev.specialite || "",
        groupe: ev.groupe || "",
      });
    }
    const g = groupes.get(key);
    const typeLabel = TYPE_LABEL[ev.typeEvaluation] || ev.typeEvaluation;
    if (!g.types.includes(typeLabel)) g.types.push(typeLabel);
    g.evaluationIds.push(ev.id);

    // Le statut du groupe = le plus "avancé" de ses évaluations
    // (si une est valide et l'autre soumis, on montre valide).
    const gStatut = statutAffichage(g.statutBrut);
    const evStatut = statutAffichage(ev.statutValidation);
    if (evStatut === STATUT.VALIDE) g.statut = STATUT.VALIDE;
    else if (evStatut === STATUT.REFUSE && gStatut === STATUT.ATTENTE)
      g.statut = STATUT.REFUSE;
    else if (gStatut === STATUT.ATTENTE) g.statut = evStatut;
    // envoyeLe = la plus ancienne soumission du groupe
    if (ev.soumisLe && (!g.envoyeLe || ev.soumisLe < g.envoyeLe))
      g.envoyeLe = ev.soumisLe;
    // traiteLe = la plus récente décision
    if (ev.traiteLe && (!g.traiteLe || ev.traiteLe > g.traiteLe))
      g.traiteLe = ev.traiteLe;

    // Notes de cette évaluation -> lignes
    for (const n of ev.notes || []) {
      const etId = Number(n.etudiantId);
      if (!Number.isInteger(etId) || etId <= 0) continue;
      if (!g.lignesMap.has(etId)) {
        g.lignesMap.set(etId, {
          nom: `Étudiant #${etId}`,
          etudiantId: etId,
          notes: {},
          moy: null,
        });
      }
      const ligne = g.lignesMap.get(etId);
      const bareme = Number(ev.bareme) || 20;
      const val20 = n.valeur !== "" && n.valeur !== null && n.valeur !== undefined
        ? scaleTo20(n.valeur, bareme)
        : null;
      ligne.notes[typeLabel] = val20;
    }
  }

  // Finalise les lignes : calcule la moyenne de chaque ligne.
  return [...groupes.values()].map((g) => {
    const lignes = [...g.lignesMap.values()].map((l) => {
      // Initialise les types manquants à null
      for (const t of g.types) if (!(t in l.notes)) l.notes[t] = null;
      l.moy = moyLigne(l.notes);
      return l;
    });
    return { ...g, lignes };
  });
};

// ─── Hook réactif : liste des soumissions (admin) ───
//
// Récupère les soumissions depuis le backend au montage et expose une fonction
// `reload` pour rafraîchir après une validation/refus. L'admin voit toutes les
// évaluations soumises/validées/refusées ; l'enseignant ne voit que les siennes.
export function useSoumissions() {
  const [liste, setListe] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await listerSoumissionsSoap({ limit: 100 });
      setListe(transformerSoumissions(r.evaluations || []));
    } catch (e) {
      setError(e.message);
      setListe([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return liste;
}

// Version avec état explicite (loading/error/reload) pour les pages qui le veulent.
export function useSoumissionsAvecEtat() {
  const [liste, setListe] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await listerSoumissionsSoap({ limit: 100 });
      setListe(transformerSoumissions(r.evaluations || []));
    } catch (e) {
      setError(e.message);
      setListe([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { liste, loading, error, reload };
}

// ─── Enseignant : envoyer une soumission ───
//
// `evaluationIds` est un tableau d'IDs d'évaluations appartenant à l'enseignant.
// Le backend les fait passer de brouillon/refuse -> soumis.
export async function envoyerSoumission({ evaluationIds, commentaire } = {}) {
  if (!Array.isArray(evaluationIds) || evaluationIds.length === 0)
    throw new Error("Aucune évaluation à soumettre.");
  return soumettreEvaluationsSoap({ evaluationIds, commentaire });
}

// ─── Administrateur : valider / refuser ───
//
// `id` est l'ID de l'évaluation à valider/refuser. Le backend valide chaque
// évaluation individuellement ; le frontend peut appeler cette fonction pour
// chaque évaluationIds du groupe.
export async function validerSoumission(id) {
  // `id` peut être la clé de groupe (string) ou un evaluationId (number).
  if (typeof id === "number" || /^\d+$/.test(String(id))) {
    return validerSoumissionSoap({ evaluationId: Number(id) });
  }
  throw new Error("validerSoumission attend un evaluationId numérique.");
}

export async function refuserSoumission(id, motif) {
  if (typeof id === "number" || /^\d+$/.test(String(id))) {
    return refuserSoumissionSoap({
      evaluationId: Number(id),
      motif,
    });
  }
  throw new Error("refuserSoumission attend un evaluationId numérique.");
}

// Valide toutes les évaluations d'un groupe de soumission.
export async function validerGroupeSoumission(groupeSoumission) {
  const ids = groupeSoumission?.evaluationIds || [];
  if (!ids.length) return { validated: 0 };
  let validated = 0;
  for (const evaluationId of ids) {
    try {
      await validerSoumissionSoap({ evaluationId });
      validated++;
    } catch (e) {
      // Continue même si une échoue (déjà validée, etc.)
    }
  }
  return { validated };
}

export async function refuserGroupeSoumission(groupeSoumission, motif) {
  const ids = groupeSoumission?.evaluationIds || [];
  if (!ids.length) return { refused: 0 };
  let refused = 0;
  for (const evaluationId of ids) {
    try {
      await refuserSoumissionSoap({ evaluationId, motif });
      refused++;
    } catch (e) {
      // Continue
    }
  }
  return { refused };
}

// ─── Étudiant : bulletins validés ───
//
// Récupère les notes VALIDÉES de l'étudiant connecté depuis le backend
// (obtenirNotesParEtudiant filtre par statutValidation='valide' côté serveur
// quand l'appelant est un étudiant). Regroupe par matière pour produire
// des "bulletins" au format attendu par la page Bulletins.jsx.
//
// `liste` est conservé pour compatibilité mais n'est plus utilisé : on fetch
// directement depuis le backend avec l'ID de l'étudiant connecté.
// `nom` est ignoré (l'identification se fait par idUtilisateur, pas par nom).
export async function bulletinsDe(liste, nom) {
  // Étudiant connecté : son idUtilisateur = son etudiantId.
  const etudiantId = getIdUtilisateur();
  if (!etudiantId) return [];

  try {
    const r = await obtenirNotesParEtudiant({ etudiantId });
    const notes = r.notes || [];
    if (!notes.length) return [];

    // Regroupe par matiereId -> { matiere, coef, types, notes, moy, valideLe }
    const parMatiere = new Map();
    for (const n of notes) {
      const ev = n.evaluation;
      if (!ev) continue;
      const key = ev.matiereId;
      if (!parMatiere.has(key)) {
        parMatiere.set(key, {
          id: key,
          classe: classeLabel(ev),
          matiere: ev.titre ? ev.titre.replace(/^(DS|TP|Examen|EXAMEN)\s+/i, "") : `#${ev.matiereId}`,
          matiereId: ev.matiereId,
          coef: Number(ev.coefficient) || 1,
          types: [],
          notes: {}, // typeLabel -> valeur sur 20
          moy: null,
          valideLe: "",
        });
      }
      const b = parMatiere.get(key);
      const typeLabel = TYPE_LABEL[ev.typeEvaluation] || ev.typeEvaluation;
      if (!b.types.includes(typeLabel)) b.types.push(typeLabel);
      const bareme = Number(ev.bareme) || 20;
      const val20 = n.valeur !== "" && n.valeur !== null
        ? scaleTo20(n.valeur, bareme)
        : null;
      b.notes[typeLabel] = val20;
      b.valideLe = b.valideLe || new Date().toISOString();
    }

    const bulletins = [...parMatiere.values()].map((b) => {
      // Initialise les types manquants à null
      for (const t of b.types) if (!(t in b.notes)) b.notes[t] = null;
      b.moy = moyLigne(b.notes);
      return b;
    });

    return bulletins;
  } catch (e) {
    console.error("bulletinsDe error:", e);
    return [];
  }
}

export function moyenneGenerale(bulletins) {
  const ok = bulletins.filter((b) => b.moy != null);
  const coefs = ok.reduce((s, b) => s + b.coef, 0);
  return coefs ? ok.reduce((s, b) => s + b.moy * b.coef, 0) / coefs : null;
}

// ─── Hook réactif : bulletins validés de l'étudiant connecté ───
//
// Récupère les bulletins validés depuis le backend (async) et les expose
// dans un state React. Utilisé par Bulletins.jsx et MesBulletinsValides.jsx.
//
// Retourne { bulletins, loading, error, reload }.
export function useBulletinsValides() {
  const [bulletins, setBulletins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await bulletinsDe([], "");
      setBulletins(r || []);
    } catch (e) {
      setError(e.message);
      setBulletins([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { bulletins, loading, error, reload };
}