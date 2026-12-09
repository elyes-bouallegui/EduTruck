// src/notesClient.js
// Client SOAP du frontend pour notes-service.
// Parle au backend via /soap/notes (proxy Vite vers http://localhost:3005/soap/notes).
// Noms d'opérations et de champs = notes.wsdl (document/literal, namespace http://example.com/notes).
import { getJeton } from "./clientEsb";

const ENDPOINT = "/soap/notes";
const NS = "http://example.com/notes";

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

// Éléments répétés (maxOccurs="unbounded") : toujours renvoyés sous forme de tableau
const ARRAY_KEYS = new Set([
  "evaluations",
  "notes",
  "distribution",
  "classement",
  "evaluationIds",
  "historique",
]);

// Entiers du WSDL. valeur / bareme / coefficient restent des TEXTES (xsd:string dans le WSDL).
const NUMBER_KEYS = new Set([
  "id",
  "matiereId",
  "enseignantId",
  "evaluationId",
  "etudiantId",
  "noteId",
  "semestre",
  "rang",
  "currentPage",
  "totalPages",
  "totalItems",
  "totalNotes",
  "gradedNotes",
  "deletedNotes",
  "totalEvaluations",
  "gradedEvaluations",
  "missingEvaluations",
  "totalStudents",
  "gradedStudents",
  "missingStudents",
  "rankedStudents",
  "count",
  "saved",
  "created",
  "updated",
  "moyenne",
  "min",
  "max",
  "moyenneSur20",
  "medianeSur20",
  "ecartTypeSur20",
  "overallMoyenne",
  "submitted",
  "traitePar",
  "total",
  "acteurId",
]);

function parseNode(node) {
  const children = [...node.children];
  if (children.length === 0) return node.textContent;

  const obj = {};
  children.forEach((c) => {
    const key = c.localName;
    const value = convert(key, parseNode(c));
    if (ARRAY_KEYS.has(key)) (obj[key] ||= []).push(value);
    else obj[key] = value;
  });
  return obj;
}

function convert(key, value) {
  if (typeof value !== "string") return value;
  if (key === "success") return value === "true";
  if (key === "includeBrouillon") return value === "true";
  if (NUMBER_KEYS.has(key)) return value === "" ? null : Number(value);
  return value;
}

// Sérialise un champ. Le schéma du WSDL n'est pas "qualified" : les enfants du
// corps sont donc sans namespace (xmlns=""), et leurs propres enfants l'héritent.
// - tableau  -> éléments répétés
// - objet    -> élément imbriqué (ex : <notes><etudiantId/><valeur/></notes>)
function serialize(key, value, top = true) {
  if (value === undefined || value === null) return "";
  if (Array.isArray(value))
    return value.map((x) => serialize(key, x, top)).join("");
  const attr = top ? ' xmlns=""' : "";
  if (typeof value === "object") {
    const inner = Object.entries(value)
      .map(([k, v]) => serialize(k, v, false))
      .join("");
    return `<${key}${attr}>${inner}</${key}>`;
  }
  return `<${key}${attr}>${esc(value)}</${key}>`;
}

async function call(op, fields = {}) {
  // Document/literal : l'élément racine est "<op>Request" ; SOAPAction = nom de l'opération.
  const body = Object.entries(fields)
    .map(([k, v]) => serialize(k, v))
    .join("");

  const envelope = `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><${op}Request xmlns="${NS}">${body}</${op}Request></soap:Body></soap:Envelope>`;

  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "text/xml; charset=utf-8",
        SOAPAction: `"${op}"`,
      },
      body: envelope,
    });
  } catch {
    throw new Error(
      "Service des notes injoignable. Vérifiez qu'il est démarré (port 3005).",
    );
  }

  if (res.status === 502 || res.status === 503 || res.status === 504) {
    throw new Error(
      `Service des notes injoignable (HTTP ${res.status}). Vérifiez qu'il est démarré (port 3005).`,
    );
  }

  const text = await res.text();
  const doc = new DOMParser().parseFromString(text, "text/xml");

  if (doc.getElementsByTagName("parsererror").length) {
    throw new Error(
      `Réponse invalide du serveur (HTTP ${res.status}). Le proxy /soap/notes est-il configuré ?`,
    );
  }

  const fault =
    doc.getElementsByTagNameNS("*", "faultstring")[0] ||
    doc.getElementsByTagNameNS("*", "Text")[0];
  if (fault) throw new Error(fault.textContent);

  const resp = doc.getElementsByTagNameNS("*", op + "Response")[0];
  if (!resp)
    throw new Error(`Réponse invalide du serveur (HTTP ${res.status}).`);

  const out = parseNode(resp);
  const result = typeof out === "object" ? out : {};

  // Ce backend répond success=false + message au lieu d'une erreur SOAP
  if (result.success === false) {
    throw new Error(result.message || "Opération refusée.");
  }
  return result;
}

/* ---------------- Évaluations (enseignant ou admin) ---------------- */

// Évaluations de l'enseignant connecté (le backend filtre déjà par enseignant).
// Triées de la plus récente à la plus ancienne.
export async function listerEvaluations({
  matiereId,
  niveau,
  filiere,
  specialite,
  groupe,
  typeEvaluation,
  semestre,
  anneeUniversitaire,
  page = 1,
  limit = 100,
} = {}) {
  const r = await call("listerEvaluations", {
    jeton: getJeton(),
    matiereId,
    niveau,
    filiere,
    specialite,
    groupe,
    typeEvaluation,
    semestre,
    anneeUniversitaire,
    page,
    limit,
  });

  return {
    evaluations: r.evaluations || [],
    totalItems: r.totalItems ?? 0,
  };
}

export const creerEvaluation = ({
  matiereId,
  titre,
  typeEvaluation,
  bareme,
  coefficient,
  niveau,
  filiere,
  specialite,
  groupe,
  dateEvaluation,
  semestre,
  anneeUniversitaire,
}) =>
  call("creerEvaluation", {
    jeton: getJeton(),
    matiereId,
    titre,
    typeEvaluation,
    bareme,
    coefficient,
    niveau,
    filiere,
    specialite,
    groupe,
    dateEvaluation,
    semestre,
    anneeUniversitaire,
  });

/* ---------------- Notes ---------------- */

// Notes d'une évaluation : [{ id, evaluationId, etudiantId, valeur ("" si vide), commentaire }]
export async function obtenirNotesParEvaluation(evaluationId) {
  const r = await call("obtenirNotesParEvaluation", {
    jeton: getJeton(),
    evaluationId,
  });
  return {
    evaluation: r.evaluation || null,
    notes: r.notes || [],
    totalNotes: r.totalNotes ?? 0,
    gradedNotes: r.gradedNotes ?? 0,
  };
}

// Enregistre / met à jour plusieurs notes en une transaction (enseignant propriétaire uniquement).
// notes = [{ etudiantId, valeur }] ; valeur "" efface la note.
export const saisirNotesEnMasse = ({ evaluationId, notes }) =>
  call("saisirNotesEnMasse", { jeton: getJeton(), evaluationId, notes });

/* ---------------- Notes étudiant & Statistiques ---------------- */

export async function obtenirNotesParEtudiant({
  etudiantId,
  matiereId,
  semestre,
  anneeUniversitaire,
} = {}) {
  const r = await call("obtenirNotesParEtudiant", {
    jeton: getJeton(),
    etudiantId,
    matiereId,
    semestre,
    anneeUniversitaire,
  });
  return {
    etudiantId: r.etudiantId ?? 0,
    totalNotes: r.totalNotes ?? 0,
    gradedNotes: r.gradedNotes ?? 0,
    notes: r.notes || [],
  };
}

export async function calculerMoyenneEtudiant({
  etudiantId,
  matiereId,
  semestre,
  anneeUniversitaire,
} = {}) {
  const r = await call("calculerMoyenneEtudiant", {
    jeton: getJeton(),
    etudiantId,
    matiereId,
    semestre,
    anneeUniversitaire,
  });
  return {
    etudiantId: r.etudiantId ?? 0,
    moyenne: r.moyenne ?? null,
    totalEvaluations: r.totalEvaluations ?? 0,
    gradedEvaluations: r.gradedEvaluations ?? 0,
    missingEvaluations: r.missingEvaluations ?? 0,
  };
}

export async function calculerMoyenneClasse({
  niveau,
  filiere,
  specialite,
  groupe,
  matiereId,
  semestre,
  anneeUniversitaire,
} = {}) {
  const r = await call("calculerMoyenneClasse", {
    jeton: getJeton(),
    niveau,
    filiere,
    specialite,
    groupe,
    matiereId,
    semestre,
    anneeUniversitaire,
  });
  return {
    moyenne: r.moyenne ?? null,
    totalStudents: r.totalStudents ?? 0,
    gradedStudents: r.gradedStudents ?? 0,
  };
}

export async function obtenirStatistiquesEvaluation(evaluationId) {
  return call("obtenirStatistiquesEvaluation", {
    jeton: getJeton(),
    evaluationId,
  });
}

export async function obtenirClassementEtudiants({
  niveau,
  filiere,
  specialite,
  groupe,
  matiereId,
  semestre,
  anneeUniversitaire,
} = {}) {
  const r = await call("obtenirClassementEtudiants", {
    jeton: getJeton(),
    niveau,
    filiere,
    specialite,
    groupe,
    matiereId,
    semestre,
    anneeUniversitaire,
  });
  return {
    totalStudents: r.totalStudents ?? 0,
    rankedStudents: r.rankedStudents ?? 0,
    classement: r.classement || [],
  };
}

/* ---------------- Soumission / Validation du workflow ---------------- */

// L'enseignant envoie une ou plusieurs de SES évaluations à l'administration.
// evaluationIds = [int] ; transitions : brouillon/refuse -> soumis.
export async function soumettreEvaluations({ evaluationIds, commentaire } = {}) {
  const r = await call("soumettreEvaluations", {
    jeton: getJeton(),
    evaluationIds: Array.isArray(evaluationIds) ? evaluationIds : [evaluationIds],
    commentaire: commentaire || undefined,
  });
  return {
    submitted: r.submitted ?? 0,
    evaluationIds: r.evaluationIds || [],
  };
}

// Admin : toutes les évaluations (soumis/valide/refuse par défaut).
// Enseignant : uniquement les siennes (tous statuts).
export async function listerSoumissions({
  statut,
  matiereId,
  enseignantId,
  niveau,
  filiere,
  specialite,
  groupe,
  semestre,
  anneeUniversitaire,
  includeBrouillon,
  page = 1,
  limit = 100,
} = {}) {
  const r = await call("listerSoumissions", {
    jeton: getJeton(),
    statut,
    matiereId,
    enseignantId,
    niveau,
    filiere,
    specialite,
    groupe,
    semestre,
    anneeUniversitaire,
    includeBrouillon,
    page,
    limit,
  });
  return {
    evaluations: r.evaluations || [],
    currentPage: r.currentPage ?? 1,
    totalPages: r.totalPages ?? 0,
    totalItems: r.totalItems ?? 0,
  };
}

// Admin valide une évaluation soumise (soumis -> valide). Les notes deviennent officielles.
export const validerSoumission = ({ evaluationId, commentaire } = {}) =>
  call("validerSoumission", {
    jeton: getJeton(),
    evaluationId,
    commentaire: commentaire || undefined,
  });

// Admin refuse une évaluation soumise (soumis -> refuse) avec un motif obligatoire (>= 5 caractères).
export const refuserSoumission = ({ evaluationId, motif, commentaire } = {}) =>
  call("refuserSoumission", {
    jeton: getJeton(),
    evaluationId,
    motif,
    commentaire: commentaire || undefined,
  });

// L'enseignant consulte le statut de validation de SES évaluations.
export const obtenirStatutSoumission = (evaluationId) =>
  call("obtenirStatutSoumission", { jeton: getJeton(), evaluationId });

// Historique auditable des décisions d'une évaluation (soumis | valide | refuse).
export async function obtenirHistoriqueDecisions(evaluationId) {
  const r = await call("obtenirHistoriqueDecisions", {
    jeton: getJeton(),
    evaluationId,
  });
  return {
    evaluationId: r.evaluationId ?? 0,
    total: r.total ?? 0,
    historique: r.historique || [],
  };
}
