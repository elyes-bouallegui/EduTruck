// src/pages/Etudiant/utils/etudiantData.js
// Charge le relevé réel de l'étudiant connecté depuis etudiants-service, matiere-service et notes-service.
import { FILIERES } from "../../../composants/donnees";
import { getIdUtilisateur } from "../../../clientEsb";
import { obtenirEtudiant } from "../../../clientEtudiants";
import { listerMatieres } from "../../../clientMatiere";
import {
  calculerMoyenneEtudiant,
  obtenirClassementEtudiants,
  obtenirNotesParEtudiant,
} from "../../../clientNotes";
import { anneeUniversitaireCourante } from "./demandesUniversite";

const AVEC_TP = { ds: 0.3, tp: 0.2, examen: 0.5 };
const SANS_TP = { ds: 0.3, tp: 0, examen: 0.7 };

const NIVEAUX_FR = {
  1: "1ère année",
  2: "2ème année",
  3: "3ème année",
  M: "Mastère",
};

const iconForSubject = (name = "") => {
  const s = name.toLowerCase();
  if (/algo|prog|code|logiciel|java|python|web|dev/.test(s)) return "code";
  if (/base|donn|sql|bd/.test(s)) return "database";
  if (/réseau|reseau|tél|tele|sécur|secur/.test(s)) return "network";
  if (/web|soa|cloud|internet/.test(s)) return "globe";
  if (/syst|archi|mat|phys|élec|elec|méc|mec/.test(s)) return "monitor";
  return "file";
};

const scaleScore20 = (valeur, bareme) => {
  const v = parseFloat(String(valeur).replace(",", "."));
  const b = Number(bareme) || 20;
  if (!Number.isFinite(v) || b <= 0) return null;
  return (v / b) * 20;
};

const formatFiliere = (code) => {
  const f = FILIERES.find((x) => x.id === code);
  return f ? `${f.short} · ${f.nom}` : code || "Non renseignée";
};

const emptySemesters = (annee) => [
  {
    id: "S1",
    label: "Semestre 1",
    periode: `Sept. ${annee.split("-")[0]} – Janv. ${annee.split("-")[1] || ""}`,
    statut: "en_cours",
    rang: null,
    effectif: 0,
    matieres: [],
  },
  {
    id: "S2",
    label: "Semestre 2",
    periode: `Févr. ${annee.split("-")[1] || annee.split("-")[0]} – Juin ${annee.split("-")[1] || annee.split("-")[0]}`,
    statut: "en_cours",
    rang: null,
    effectif: 0,
    matieres: [],
  },
];

export const SEMESTRES = emptySemesters(anneeUniversitaireCourante());

export const fmt = (n) =>
  n === null || n === undefined || Number.isNaN(n)
    ? "—"
    : Number(n).toFixed(2).replace(".", ",");

/** Moyenne d'une matière (ignore les notes pas encore saisies). null si aucune note. */
export function moyenneMatiere(m) {
  const poids = m?.poids || AVEC_TP;
  let somme = 0;
  let totalPoids = 0;
  for (const k of Object.keys(poids)) {
    const v = m[k];
    if (poids[k] > 0 && v !== null && v !== undefined && !Number.isNaN(v)) {
      somme += v * poids[k];
      totalPoids += poids[k];
    }
  }
  return totalPoids ? somme / totalPoids : null;
}

/** Moyenne générale pondérée par les coefficients. */
export function moyenneGenerale(matieres = []) {
  let somme = 0;
  let coefs = 0;
  matieres.forEach((m) => {
    const a = moyenneMatiere(m);
    if (a !== null) {
      somme += a * (Number(m.coef) || 1);
      coefs += Number(m.coef) || 1;
    }
  });
  return coefs ? somme / coefs : null;
}

export const mention = (a) =>
  a === null || a === undefined
    ? "—"
    : a < 10
      ? "Ajourné"
      : a < 12
        ? "Passable"
        : a < 14
          ? "Assez bien"
          : a < 16
            ? "Bien"
            : "Très bien";

export const mentionClass = (a) =>
  a === null || a === undefined
    ? "mention-none"
    : a < 10
      ? "mention-fail"
      : a < 12
        ? "mention-pass"
        : a < 14
          ? "mention-average"
          : a < 16
            ? "mention-good"
            : "mention-excellent";

export const decision = (moyenne, statut) =>
  statut !== "disponible"
    ? "En attente"
    : moyenne !== null && moyenne >= 10
      ? "Admis"
      : "À rattraper";

export const appreciation = (moyenne, statut) => {
  if (statut !== "disponible" || moyenne === null)
    return "Bulletin provisoire : les notes d'examen ne sont pas toutes publiées.";
  if (moyenne >= 16) return "Excellent travail. Félicitations du conseil de classe.";
  if (moyenne >= 14) return "Très bon semestre. Continue sur cette lancée.";
  if (moyenne >= 12) return "Résultats satisfaisants. Peut encore progresser.";
  if (moyenne >= 10) return "Semestre validé. Des efforts restent à fournir.";
  return "Résultats insuffisants. Un travail de rattrapage est nécessaire.";
};

export async function getReleve() {
  const annee = anneeUniversitaireCourante();
  const baseSemestres = emptySemesters(annee);
  const idUtilisateur = getIdUtilisateur();

  const emptyResult = {
    etudiant: {
      idUtilisateur: idUtilisateur || 0,
      annee,
      numero: "Non attribué",
      filiere: "Non renseignée",
      niveau: "Non renseigné",
      groupe: "",
      statutAcademique: "NON_RENSEIGNE",
    },
    semestres: baseSemestres,
    moyenneServeur: null,
    ranking: [],
    notesBrutes: [],
    isLive: false,
  };

  if (!idUtilisateur) return emptyResult;

  const [dossierRes, notesRes, avgRes] = await Promise.allSettled([
    obtenirEtudiant(idUtilisateur),
    obtenirNotesParEtudiant({ etudiantId: idUtilisateur }),
    calculerMoyenneEtudiant({ etudiantId: idUtilisateur }),
  ]);

  const dossier =
    dossierRes.status === "fulfilled" ? dossierRes.value.etudiant : null;
  const notesBrutes =
    notesRes.status === "fulfilled" ? notesRes.value.notes || [] : [];
  const moyenneServeur =
    avgRes.status === "fulfilled" ? avgRes.value.moyenne : null;

  let matieresClasse = [];
  if (dossier?.niveau && dossier?.filiere && dossier?.specialite) {
    try {
      const mRes = await listerMatieres({
        niveau: dossier.niveau,
        filiere: dossier.filiere,
        specialite: dossier.specialite,
        limit: 100,
      });
      matieresClasse = mRes.matieres || [];
    } catch {
      /* matiere-service optionnel si indisponible */
    }
  }

  let ranking = [];
  let effectif = 0;
  let monRang = null;
  if (
    dossier?.niveau &&
    dossier?.filiere &&
    dossier?.specialite &&
    dossier?.groupe &&
    dossier?.statutAcademique === "APPROUVE"
  ) {
    try {
      const clRes = await obtenirClassementEtudiants({
        niveau: dossier.niveau,
        filiere: dossier.filiere,
        specialite: dossier.specialite,
        groupe: dossier.groupe,
      });
      ranking = clRes.classement || [];
      effectif = clRes.totalStudents || ranking.length;
      monRang =
        ranking.find((r) => Number(r.etudiantId) === Number(idUtilisateur))
          ?.rang ?? null;
    } catch {
      /* classement indisponible */
    }
  }

  // Group notes by semester & subject
  const matieresById = new Map(matieresClasse.map((m) => [m.id, m]));
  const buildSemesterSubjects = (semNum) => {
    const semNotes = notesBrutes.filter(
      (n) => (Number(n.evaluation?.semestre) || 1) === semNum,
    );

    const entries = new Map();

    // Preload all class subjects into S1 when no semester metadata splits subjects
    if (semNum === 1) {
      for (const m of matieresClasse) {
        entries.set(m.id, {
          id: m.id,
          nom: m.nom_matiere,
          icon: iconForSubject(m.nom_matiere),
          enseignant: "Équipe pédagogique",
          coef: Number(m.coefficient) || 1,
          poids: { ...AVEC_TP },
          ds: null,
          tp: null,
          examen: null,
        });
      }
    }

    for (const n of semNotes) {
      const ev = n.evaluation;
      if (!ev) continue;
      const mid = ev.matiereId;
      if (!entries.has(mid)) {
        const ref = matieresById.get(mid);
        const label = ref?.nom_matiere || ev.titre || `Matière #${mid}`;
        entries.set(mid, {
          id: mid,
          nom: label,
          icon: iconForSubject(label),
          enseignant: "Équipe pédagogique",
          coef: Number(ref?.coefficient || ev.coefficient) || 1,
          poids: { ...AVEC_TP },
          ds: null,
          tp: null,
          examen: null,
        });
      }

      const row = entries.get(mid);
      const score20 =
        n.valeur === "" || n.valeur === null
          ? null
          : scaleScore20(n.valeur, ev.bareme);
      if (score20 === null) continue;

      const t = String(ev.typeEvaluation || "").toUpperCase();
      if (t === "TP") row.tp = score20;
      else if (t === "EXAMEN" || t === "EXAM") row.examen = score20;
      else row.ds = score20; // DS / TD / ORAL
    }

    const list = [...entries.values()].map((m) => ({
      ...m,
      poids: m.tp === null && m.ds !== null && m.examen !== null ? SANS_TP : m.poids,
    }));

    return list;
  };

  const s1Mats = buildSemesterSubjects(1);
  const s2Mats = buildSemesterSubjects(2);

  const semestres = [
    {
      ...baseSemestres[0],
      rang: monRang,
      effectif,
      statut:
        s1Mats.length > 0 && s1Mats.every((m) => m.examen !== null)
          ? "disponible"
          : "en_cours",
      matieres: s1Mats,
    },
    {
      ...baseSemestres[1],
      rang: null,
      effectif,
      statut:
        s2Mats.length > 0 && s2Mats.every((m) => m.examen !== null)
          ? "disponible"
          : "en_cours",
      matieres: s2Mats,
    },
  ];

  const anneeEffective = dossier?.anneeUniversitaire || annee;

  return {
    etudiant: {
      idUtilisateur,
      annee: anneeEffective,
      numero: dossier?.numeroEtudiant || "Non attribué",
      filiere: dossier?.filiere
        ? formatFiliere(dossier.filiere)
        : "Non renseignée",
      niveau: dossier?.niveau
        ? NIVEAUX_FR[dossier.niveau] || `Niveau ${dossier.niveau}`
        : "Non renseigné",
      specialite: dossier?.specialite || "",
      groupe: dossier?.groupe || "",
      statutAcademique: dossier?.statutAcademique || "NON_RENSEIGNE",
    },
    semestres,
    moyenneServeur,
    ranking,
    notesBrutes,
    isLive: true,
  };
}
