// src/matiereClient.js
// Client SOAP du frontend pour matiere-service.
// Parle au backend via /soap/matiere (proxy vers http://localhost:3004/soap/matiere).
import { getJeton } from "./clientEsb";

const ENDPOINT = "/soap/matiere";
const NS = "http://example.com/matiere";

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

// Champs toujours renvoyés sous forme de tableau (même vides ou à 1 élément)
const ARRAY_KEYS = new Set(["matieres", "enseignants", "specialites"]);
const NUMBER_KEYS = new Set([
  "id",
  "coefficient",
  "enseignantId",
  "matiereId",
  "currentPage",
  "totalPages",
  "totalItems",
  "totalCoefficients",
  "totalMatieres",
  "totalEnseignants",
  "deletedAssignments",
]);

// Convertit un élément XML en objet JS (texte, nombre, booléen, objet ou tableau)
function parseNode(node) {
  const children = [...node.children];
  if (children.length === 0) return node.textContent;

  const obj = {};
  children.forEach((c) => {
    const key = c.localName;
    const value = convert(key, parseNode(c));
    if (ARRAY_KEYS.has(key)) {
      (obj[key] ||= []).push(value);
    } else {
      obj[key] = value;
    }
  });
  return obj;
}

function convert(key, value) {
  if (typeof value !== "string") return value;
  if (key === "success" || /^is[A-Z]/.test(key)) return value === "true";
  if (NUMBER_KEYS.has(key)) return Number(value);
  return value;
}

async function call(op, fields = {}) {
  // Document/literal : l'élément racine s'appelle "<Operation>Request" (nom de l'élément du WSDL),
  // alors que SOAPAction contient le nom de l'opération.
  // Le WSDL de matiere-service ne qualifie pas les éléments enfants (xmlns="")
  const body = Object.entries(fields)
    .filter(([, v]) => v !== undefined && v !== null)
    // un tableau devient une suite d'éléments répétés (ex : specialites)
    .flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, v]]))
    .map(([k, v]) => `<${k} xmlns="">${esc(v)}</${k}>`)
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
      "Service matières injoignable. Vérifiez qu'il est démarré (port 3004).",
    );
  }

  if (res.status === 502 || res.status === 503 || res.status === 504) {
    throw new Error(
      `Service matières injoignable (HTTP ${res.status}). Vérifiez qu'il est démarré (port 3004).`,
    );
  }

  const text = await res.text();
  const doc = new DOMParser().parseFromString(text, "text/xml");

  if (doc.getElementsByTagName("parsererror").length) {
    throw new Error(`Réponse invalide du serveur (HTTP ${res.status}).`);
  }

  // Fault SOAP 1.1 (faultstring) ou 1.2 (Reason/Text) : on affiche le vrai message
  const fault =
    doc.getElementsByTagNameNS("*", "faultstring")[0] ||
    doc.getElementsByTagNameNS("*", "Text")[0];
  if (fault) throw new Error(fault.textContent);

  // Ici la réponse s'appelle "<Operation>Response" (et non "Reponse")
  const resp = doc.getElementsByTagNameNS("*", op + "Response")[0];
  if (!resp) {
    throw new Error(`Réponse invalide du serveur (HTTP ${res.status}).`);
  }

  const out = parseNode(resp);
  const result = typeof out === "object" ? out : {};

  // Ce backend répond success=false + message au lieu d'une erreur SOAP
  if (result.success === false) {
    throw new Error(result.message || "Opération refusée.");
  }

  return result;
}

/* ---------------- Lecture (jeton requis, tous les rôles) ---------------- */

// Liste paginée (limit max = 100 côté backend) + total des coefficients de la classe.
// niveau ("1" | "2" | "3" | "M"), filiere (code) et specialite filtrent sur la classe choisie ;
// search filtre sur le nom de la matière.
export async function listerMatieres({
  niveau,
  filiere,
  specialite,
  page = 1,
  limit = 100,
  search,
} = {}) {
  const r = await call("GetMatieres", {
    jeton: getJeton(),
    page,
    limit,
    search: search || undefined,
    niveau,
    filiere,
    specialite,
  });
  return {
    matieres: r.matieres || [],
    currentPage: r.currentPage ?? 1,
    totalPages: r.totalPages ?? 0,
    totalItems: r.totalItems ?? 0,
    totalCoefficients: r.totalCoefficients ?? 0,
  };
}

// Enseignants (ids + rôles) affectés à une matière
export async function enseignantsParMatiere(matiereId) {
  const r = await call("GetEnseignantsByMatiere", {
    jeton: getJeton(),
    matiereId,
  });
  return { enseignants: r.enseignants || [] };
}

// Matières d'un enseignant, avec ses rôles (isResponsable / isCoEnseignant / isTP)
export async function matieresParEnseignant(enseignantId) {
  const r = await call("GetMatieresByEnseignant", {
    jeton: getJeton(),
    enseignantId,
  });
  return { matieres: r.matieres || [] };
}

/* ---------------- Écriture (jeton administrateur) ---------------- */

export const creerMatiere = ({
  nom_matiere,
  coefficient,
  description,
  niveau,
  filiere,
  specialite,
}) =>
  call("CreateMatiere", {
    jeton: getJeton(),
    nom_matiere,
    coefficient,
    description: description || undefined,
    niveau,
    filiere,
    specialite,
  });

export const modifierMatiere = ({
  id,
  nom_matiere,
  coefficient,
  description,
  niveau,
  filiere,
  specialite,
}) =>
  call("UpdateMatiere", {
    jeton: getJeton(),
    id,
    nom_matiere,
    coefficient,
    description: description || undefined,
    niveau,
    filiere,
    specialite,
  });

export const supprimerMatiere = (id) =>
  call("DeleteMatiere", { jeton: getJeton(), id });

export const assignerEnseignant = ({
  enseignantId,
  matiereId,
  isResponsable,
  isCoEnseignant,
  isTP,
}) =>
  call("AssignEnseignantToMatiere", {
    jeton: getJeton(),
    enseignantId,
    matiereId,
    isResponsable,
    isCoEnseignant,
    isTP,
  });

// Retire l'affectation d'un enseignant à une matière
export const retirerAffectation = ({ enseignantId, matiereId }) =>
  call("UnassignEnseignantFromMatiere", {
    jeton: getJeton(),
    enseignantId,
    matiereId,
  });

/* ---------------- Spécialités des enseignants ---------------- */

// [{ enseignantId, specialite }] pour tous les enseignants
export async function listerSpecialitesEnseignants() {
  const r = await call("GetEnseignantSpecialites", { jeton: getJeton() });
  return r.specialites || [];
}

// Remplace les spécialités d'un enseignant (specialites = tableau de textes)
export const definirSpecialites = ({ enseignantId, specialites }) =>
  call("SetEnseignantSpecialites", {
    jeton: getJeton(),
    enseignantId,
    specialites,
  });
