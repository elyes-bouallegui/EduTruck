// src/etudiantsClient.js
// Client SOAP du frontend pour etudiants-service.
// Parle au backend via /soap/etudiants (proxy vers http://localhost:3006/soap/etudiants).
// Le service ne renvoie que des données académiques : l'identité (nom, e-mail...)
// appartient à l'Authentication Service (esbClient).
import { getJeton } from "./clientEsb";

const ENDPOINT = "/soap/etudiants";
const NS = "http://example.com/etudiants";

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

// Document/literal : l'élément racine est "<operation>Request" et la réponse "<operation>Response".
// Le WSDL qualifie les éléments enfants (elementFormDefault="qualified") : ils héritent du
// namespace par défaut, sans préfixe.
async function call(op, fields) {
  const body = Object.entries(fields)
    .map(([k, v]) => `<${k}>${esc(v)}</${k}>`)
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
      "Service étudiants injoignable. Vérifiez qu'il est démarré (port 3006).",
    );
  }

  if (res.status === 502 || res.status === 503 || res.status === 504) {
    throw new Error(
      `Service étudiants injoignable (HTTP ${res.status}). Vérifiez qu'il est démarré (port 3006).`,
    );
  }

  const text = await res.text();
  const doc = new DOMParser().parseFromString(text, "text/xml");

  if (doc.getElementsByTagName("parsererror").length) {
    throw new Error(`Réponse invalide du serveur (HTTP ${res.status}).`);
  }

  // Fault SOAP 1.1 (faultstring) ou 1.2 (Text) : on affiche le vrai message
  const fault =
    doc.getElementsByTagNameNS("*", "faultstring")[0] ||
    doc.getElementsByTagNameNS("*", "Text")[0];
  if (fault) throw new Error(fault.textContent);

  const resp = doc.getElementsByTagNameNS("*", `${op}Response`)[0];
  if (!resp) {
    throw new Error(`Réponse invalide du serveur (HTTP ${res.status}).`);
  }

  return resp;
}

const texte = (node, name) =>
  node.getElementsByTagNameNS("*", name)[0]?.textContent ?? "";

/**
 * Étudiants actifs et APPROUVES d'un groupe académique (enseignant ou admin).
 * Les quatre champs sont obligatoires ; le service valide la combinaison.
 * Renvoie [{ id, numeroEtudiant, niveau, filiere, specialite, groupe }].
 */
export async function listerEtudiantsParGroupe({
  niveau,
  filiere,
  specialite,
  groupe,
}) {
  const resp = await call("listerEtudiantsParGroupe", {
    jeton: getJeton(),
    niveau,
    filiere,
    specialite,
    groupe,
  });

  // Ce backend répond success=false + message au lieu d'une erreur SOAP
  if (texte(resp, "success") === "false") {
    throw new Error(texte(resp, "message") || "Opération refusée.");
  }

  return [...resp.children]
    .filter((n) => n.localName === "etudiants")
    .map((n) => ({
      id: Number(texte(n, "idUtilisateur")),
      numeroEtudiant: texte(n, "numeroEtudiant"),
      niveau: texte(n, "niveau"),
      filiere: texte(n, "filiere"),
      specialite: texte(n, "specialite"),
      groupe: texte(n, "groupe"),
    }))
    .filter((e) => Number.isInteger(e.id) && e.id > 0);
}

/**
 * Groupes d'un profil académique (niveau, filière, spécialité), enseignant ou admin.
 * Seuls les groupes comptant au moins un étudiant actif et APPROUVE sont renvoyés,
 * triés par nom. Renvoie [{ groupe, nombreEtudiants }].
 */
export async function listerGroupesAcademiques({
  niveau,
  filiere,
  specialite,
}) {
  const resp = await call("listerGroupesAcademiques", {
    jeton: getJeton(),
    niveau,
    filiere,
    specialite,
  });

  // Ce backend répond success=false + message au lieu d'une erreur SOAP
  if (texte(resp, "success") === "false") {
    throw new Error(texte(resp, "message") || "Opération refusée.");
  }

  return [...resp.children]
    .filter((n) => n.localName === "groupes")
    .map((n) => ({
      groupe: texte(n, "groupe"),
      nombreEtudiants: Number(texte(n, "nombreEtudiants")),
    }))
    .filter((g) => g.groupe !== "");
}

const parseEtudiantNode = (n) => ({
  idUtilisateur: Number(texte(n, "idUtilisateur")),
  numeroEtudiant: texte(n, "numeroEtudiant"),
  niveau: texte(n, "niveau"),
  filiere: texte(n, "filiere"),
  specialite: texte(n, "specialite"),
  dateNaissance: texte(n, "dateNaissance"),
  cin: texte(n, "cin"),
  etablissement: texte(n, "etablissement"),
  anneeUniversitaire: texte(n, "anneeUniversitaire"),
  groupe: texte(n, "groupe"),
  statutAcademique: texte(n, "statutAcademique"),
  motifRefus: texte(n, "motifRefus"),
  actif: texte(n, "actif") === "true",
  createdAt: texte(n, "createdAt"),
  updatedAt: texte(n, "updatedAt"),
});

/**
 * Liste paginée des dossiers étudiants (admin uniquement).
 */
export async function listerEtudiantsAdmin({
  page = 1,
  limit = 100,
  inclureInactifs = true,
  masquerPrive = false,
} = {}) {
  const resp = await call("listerEtudiants", {
    jeton: getJeton(),
    page,
    limit,
    inclureInactifs,
    masquerPrive,
  });

  if (texte(resp, "success") === "false") {
    throw new Error(texte(resp, "message") || "Opération refusée.");
  }

  return {
    currentPage: Number(texte(resp, "currentPage")) || 1,
    totalPages: Number(texte(resp, "totalPages")) || 0,
    totalItems: Number(texte(resp, "totalItems")) || 0,
    etudiants: [...resp.children]
      .filter((n) => n.localName === "etudiants")
      .map(parseEtudiantNode)
      .filter((e) => Number.isInteger(e.idUtilisateur) && e.idUtilisateur > 0),
  };
}

function parseSingleEtudiantResponse(resp) {
  if (texte(resp, "success") === "false") {
    const err = new Error(texte(resp, "message") || "Opération refusée.");
    err.code = texte(resp, "code");
    throw err;
  }
  const node = [...resp.children].find((n) => n.localName === "etudiant");
  return {
    message: texte(resp, "message"),
    etudiant: node ? parseEtudiantNode(node) : null,
  };
}

const cleanFields = (fields) =>
  Object.fromEntries(
    Object.entries(fields).filter(
      ([, v]) => v !== undefined && v !== null && v !== "",
    ),
  );

export async function obtenirEtudiant(idUtilisateur) {
  const resp = await call("obtenirEtudiant", {
    jeton: getJeton(),
    idUtilisateur: String(idUtilisateur),
  });
  return parseSingleEtudiantResponse(resp);
}

export async function creerEtudiant(fields) {
  const resp = await call("creerEtudiant", {
    jeton: getJeton(),
    ...cleanFields(fields),
  });
  return parseSingleEtudiantResponse(resp);
}

export async function modifierEtudiant(fields) {
  const resp = await call("modifierEtudiant", {
    jeton: getJeton(),
    ...cleanFields(fields),
  });
  return parseSingleEtudiantResponse(resp);
}

export async function soumettreProfil() {
  const resp = await call("soumettreProfil", {
    jeton: getJeton(),
  });
  return parseSingleEtudiantResponse(resp);
}

export async function traiterProfil({ idUtilisateur, decision, motifRefus }) {
  const resp = await call("traiterProfil", {
    jeton: getJeton(),
    idUtilisateur: String(idUtilisateur),
    decision,
    ...(motifRefus ? { motifRefus } : {}),
  });
  return parseSingleEtudiantResponse(resp);
}
