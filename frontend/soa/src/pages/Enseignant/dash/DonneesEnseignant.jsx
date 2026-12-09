import { createContext, useContext, useEffect, useState } from "react";
import { FILIERES, NIVEAUX } from "../../../composants/donnees";
import {
  consulterProfil,
  getIdUtilisateur,
  getNomAffiche,
} from "../../../clientEsb";
import {
  listerEtudiantsParGroupe,
  listerGroupesAcademiques,
} from "../../../clientEtudiants";
import { matieresParEnseignant } from "../../../clientMatiere";
import {
  creerEvaluation,
  listerEvaluations,
  obtenirNotesParEvaluation,
  saisirNotesEnMasse,
} from "../../../clientNotes";
import { genererPdfNotes } from "../utils/pdfNotes";
import { envoyerSoumission } from "../utils/soumissions";

export const BASE = "/enseignant"; // chemin de base des routes

/* ---------- Couleurs des trois niveaux ---------- */
export const HIGH = "#4B3F8F"; // élevé : 15 et plus
export const MID = "#8DB9F0"; // moyen : 10 à 14,9
export const LOW = "#F08F6B"; // faible : moins de 10

/* ---------- Types de notes ---------- */
// Valeurs de typeEvaluation reprises de Notes.jsx (DS | EXAMEN | TP | ORAL dans le WSDL notes).
// ⚠ TD n'y figure pas : la colonne TD des anciennes données d'exemple n'existe plus.
export const TYPES = ["TP", "DS", "EXAMEN"];
export const TYPE_LABEL = { TP: "TP", DS: "DS", EXAMEN: "Examen" };

// Barème utilisé quand une évaluation doit être créée depuis cette page
const DEFAULT_BAREME = 20;

/**
 * @deprecated Les classes viennent maintenant de useEnseignant().classes.
 * Export conservé vide uniquement pour ne pas casser un import existant
 * (ex. MessagesEnseignant.jsx, non fourni) ; il ne contient plus aucune donnée.
 */
export const CLASSES = [];

/* ---------- Correspondance matière -> classe ---------- */
// ⚠ À CONFIRMER (identique à Notes.jsx) : le service matière décrit une classe par
// niveau + filière + spécialité, alors que l'étudiant porte une chaîne libre `classe`.
// Cette fonction doit renvoyer EXACTEMENT la valeur stockée dans Utilisateur.classe.
const classeDeMatiere = (m) =>
  `${m.filiere || ""}${m.niveau || ""}${m.specialite ? `-${m.specialite}` : ""}`;

/* ---------- Valeurs par défaut d'une évaluation créée depuis cette page ---------- */
const pad = (n) => String(n).padStart(2, "0");
const isoDate = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const anneeUniversitaire = (d) => {
  const start = d.getMonth() + 1 >= 9 ? d.getFullYear() : d.getFullYear() - 1;
  return `${start}-${start + 1}`;
};
const semestreDe = (d) => {
  const m = d.getMonth() + 1;
  return m >= 9 || m === 1 ? 1 : 2;
};

/* ---------- Libellés Filière / Niveau / Section ---------- */
const NIVEAU_ORDER = new Map(NIVEAUX.map((n, idx) => [n.id, idx]));

const formatFiliereLabel = (code) =>
  FILIERES.find((f) => f.id === code)?.nom || code || "";

const formatNiveauLabel = (filiereCode, niveauId) => {
  if (!niveauId) return "";
  if (niveauId === "M")
    return filiereCode ? `${filiereCode} · Master` : "Master";
  return `${filiereCode || ""}${niveauId}`;
};

const formatSectionLabel = (specialite) => {
  if (!specialite) return "";
  const match = /\(([^()]+)\)\s*$/.exec(specialite);
  return match ? match[1] : specialite;
};

/* ---------- Utilitaires ---------- */
const toNum = (raw) => parseFloat(String(raw).replace(",", "."));
const trim = (v) => String(v ?? "").trim();
export const fmt = (v) =>
  (Math.round(v * 100) / 100).toString().replace(".", ",");
const catOf = (v) => {
  if (v >= 15) return { label: "Élevé", color: HIGH };
  if (v >= 10) return { label: "Moyen", color: MID };
  return { label: "Faible", color: LOW };
};
export const plural = (k) => `${k} ${k > 1 ? "étudiants" : "étudiant"}`;
// Le service étudiants ne renvoie que des données académiques (l'identité reste dans
// l'Authentication Service) : un étudiant est identifié par son numéro étudiant.
const nomComplet = (e) => e.numeroEtudiant || `#${e.id}`;
const initiales = (nom) => String(nom).slice(0, 2).toUpperCase();

/* ---------- Import CSV (traitement local : remplit la grille, l'enregistrement passe par SOAP) ---------- */
const norm = (s) =>
  String(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
const parseCsv = (text) => {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = lines[0].includes(";") ? ";" : ",";
  return lines.map((l) =>
    l.split(sep).map((c) => c.trim().replace(/^"|"$/g, "")),
  );
};

/* ---------- Contexte partagé entre les pages ---------- */
const Ctx = createContext(null);
export const useEnseignant = () => {
  const ctx = useContext(Ctx);
  if (!ctx)
    throw new Error(
      "useEnseignant doit être utilisé dans <EnseignantLayout> (vérifiez vos routes).",
    );
  return ctx;
};

const EMPTY_SHEET = { status: "idle", evals: {}, initial: {}, error: "" };

export function EnseignantProvider({ children }) {
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  const [boot, setBoot] = useState({ status: "loading", error: "" });
  const [classes, setClasses] = useState([]); // [{ nom, niveau, filiere, specialite, mats:[{id,nom,coef,types}] }]
  const [groupes, setGroupes] = useState({}); // { [nomClasse]: groupe choisi par l'enseignant dans la liste }
  const [groupesDispo, setGroupesDispo] = useState({
    key: "",
    status: "idle",
    list: [],
    error: "",
  }); // groupes du niveau/filière/spécialité sélectionné (etudiants-service)
  const [students, setStudents] = useState({
    key: "",
    status: "idle",
    list: [],
    error: "",
  }); // étudiants du groupe sélectionné (etudiants-service)
  const [ci, setCi] = useState(0);
  const [mi, setMi] = useState(0);
  const [focus, setFocus] = useState("Moyenne"); // Moyenne, TP, DS ou EXAMEN
  const [sheet, setSheet] = useState(EMPTY_SHEET); // évaluations + notes enregistrées de la sélection
  const [grades, setGrades] = useState({}); // { [type]: { [etudiantId]: texte saisi } }
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savedCount, setSavedCount] = useState(0);
  const [saveError, setSaveError] = useState("");
  const [q, setQ] = useState("");
  const [importMsg, setImportMsg] = useState(null);
  const [submittedMsg, setSubmittedMsg] = useState("");
  const [teacherId, setTeacherId] = useState(() => getIdUtilisateur() || 0);
  const msgKey = `edutruck_teacher_msgs_${teacherId || "default"}`;
  const [messages, setMessagesState] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(msgKey) || "{}");
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      setMessagesState(JSON.parse(localStorage.getItem(msgKey) || "{}"));
    } catch {
      setMessagesState({});
    }
  }, [msgKey]);

  const setMessages = (updater) => {
    setMessagesState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      try {
        localStorage.setItem(msgKey, JSON.stringify(next));
      } catch {
        /* ignore quota issues */
      }
      return next;
    });
  };

  /* ---- 1. Matières de l'enseignant (matiere-service) -> classes ---- */
  useEffect(() => {
    let off = false;
    setBoot({ status: "loading", error: "" });
    (async () => {
      try {
        let id = getIdUtilisateur();
        if (!id) id = (await consulterProfil())?.idUtilisateur || 0;
        if (!id)
          throw new Error(
            "Identifiant utilisateur introuvable : reconnectez-vous.",
          );
        if (!off) setTeacherId(id);

        const { matieres } = await matieresParEnseignant(id);
        const map = new Map();
        for (const m of matieres) {
          const nom = classeDeMatiere(m);
          if (!map.has(nom)) {
            map.set(nom, {
              nom,
              niveau: m.niveau || "",
              filiere: m.filiere || "",
              specialite: m.specialite || "",
              mats: [],
            });
          }
          map.get(nom).mats.push({
            id: m.id,
            nom: m.nom_matiere,
            coef: Number(m.coefficient) || 0,
            types: TYPES,
          });
        }
        const base = [...map.values()].sort((a, b) =>
          a.nom.localeCompare(b.nom),
        );
        if (off) return;

        setClasses(base);
        setBoot({ status: "ready", error: "" });
      } catch (e) {
        if (!off) setBoot({ status: "error", error: e.message });
      }
    })();
    return () => {
      off = true;
    };
  }, [reloadKey]);

  const ciSafe = Math.min(ci, Math.max(0, classes.length - 1));
  const clsBase = classes[ciSafe];
  const miSafe = clsBase ? Math.min(mi, clsBase.mats.length - 1) : 0;
  const mat = clsBase?.mats[miSafe];
  const types = TYPES;
  const focusT =
    focus === "Moyenne" || types.includes(focus) ? focus : "Moyenne";
  const focusLabel = focusT === "Moyenne" ? "Moyenne" : TYPE_LABEL[focusT];
  const classeNom = clsBase?.nom;
  const matId = mat?.id;
  const niveau = clsBase?.niveau;
  const filiere = clsBase?.filiere;
  const specialite = clsBase?.specialite;
  const groupe = (classeNom && groupes[classeNom]) || "";

  const filieres = [...new Set(classes.map((c) => c.filiere))].map((code) => ({
    value: code,
    label: formatFiliereLabel(code),
  }));

  const niveaux = [
    ...new Set(
      classes.filter((c) => c.filiere === filiere).map((c) => c.niveau),
    ),
  ]
    .sort(
      (a, b) =>
        (NIVEAU_ORDER.get(a) ?? 99) - (NIVEAU_ORDER.get(b) ?? 99) ||
        String(a).localeCompare(String(b)),
    )
    .map((niv) => ({
      value: niv,
      label: formatNiveauLabel(filiere, niv),
    }));

  const sections = [
    ...new Set(
      classes
        .filter((c) => c.filiere === filiere && c.niveau === niveau)
        .map((c) => c.specialite),
    ),
  ].map((sp) => ({
    value: sp,
    label: formatSectionLabel(sp),
  }));

  /* ---- 1 bis-a. Groupes disponibles pour le niveau / la filière / la spécialité ---- */
  const groupesKey = `${niveau}|${filiere}|${specialite}`;
  useEffect(() => {
    if (boot.status !== "ready" || !classeNom) return;
    let off = false;
    setGroupesDispo({
      key: groupesKey,
      status: "loading",
      list: [],
      error: "",
    });
    listerGroupesAcademiques({ niveau, filiere, specialite })
      .then((list) => {
        if (off) return;
        setGroupesDispo({ key: groupesKey, status: "ready", list, error: "" });
        // Un groupe sélectionné qui n'existe plus dans la liste est désélectionné
        setGroupes((prev) => {
          const choisi = prev[classeNom];
          if (!choisi || list.some((g) => g.groupe === choisi)) return prev;
          const { [classeNom]: _retire, ...reste } = prev;
          return reste;
        });
      })
      .catch((e) => {
        if (!off)
          setGroupesDispo({
            key: groupesKey,
            status: "error",
            list: [],
            error: e.message,
          });
      });
    return () => {
      off = true;
    };
  }, [
    boot.status,
    classeNom,
    niveau,
    filiere,
    specialite,
    groupesKey,
    reloadKey,
  ]);

  // Les champs académiques changent : le groupe sélectionné n'est plus valable
  useEffect(() => {
    setGroupes((prev) => (Object.keys(prev).length ? {} : prev));
  }, [niveau, filiere, specialite]);

  // Résultat valable uniquement pour le profil académique actuellement sélectionné
  const groupesCur =
    groupesDispo.key === groupesKey
      ? groupesDispo
      : { status: classeNom ? "loading" : "idle", list: [], error: "" };

  /* ---- 1 bis. Étudiants du groupe (etudiants-service : actifs et APPROUVES) ---- */
  const studentsKey = `${classeNom}|${groupe}`;
  useEffect(() => {
    if (boot.status !== "ready" || !classeNom || !groupe) return;
    let off = false;
    setStudents({ key: studentsKey, status: "loading", list: [], error: "" });
    listerEtudiantsParGroupe({ niveau, filiere, specialite, groupe })
      .then((list) => {
        if (off) return;
        list.sort((a, b) => nomComplet(a).localeCompare(nomComplet(b)));
        setStudents({ key: studentsKey, status: "ready", list, error: "" });
      })
      .catch((e) => {
        if (!off)
          setStudents({
            key: studentsKey,
            status: "error",
            list: [],
            error: e.message,
          });
      });
    return () => {
      off = true;
    };
  }, [
    boot.status,
    classeNom,
    niveau,
    filiere,
    specialite,
    groupe,
    studentsKey,
    reloadKey,
  ]);

  // Résultat valable uniquement pour la classe + le groupe actuellement sélectionnés
  const studentsCur =
    students.key === studentsKey
      ? students
      : { status: groupe ? "loading" : "idle", list: [], error: "" };
  const etudiants = studentsCur.list;
  const cls = clsBase && {
    ...clsBase,
    groupe,
    etudiants,
    students: etudiants.map(nomComplet),
  };

  /* ---- 2. Évaluations (une par type) et leurs notes (notes-service) ---- */
  useEffect(() => {
    if (boot.status !== "ready" || !classeNom || !matId) return;
    let off = false;
    setSheet({ ...EMPTY_SHEET, status: "loading" });
    setGrades({});
    setSaved(false);
    setSaveError("");
    setSubmittedMsg("");
    setImportMsg(null);
    (async () => {
      try {
        const entries = await Promise.all(
          TYPES.map(async (t) => {
            const l = await listerEvaluations({
              matiereId: matId,
              niveau,
              filiere,
              specialite,
              groupe,
              typeEvaluation: t,
            });
            const evaluation = l.evaluations[0] || null; // la plus récente
            const initial = {};
            if (evaluation) {
              const n = await obtenirNotesParEvaluation(evaluation.id);
              for (const x of n.notes) {
                initial[x.etudiantId] =
                  x.valeur === "" ? "" : String(Number(x.valeur));
              }
            }
            return [t, evaluation, initial];
          }),
        );
        if (off) return;
        const evals = {};
        const initial = {};
        for (const [t, ev, ini] of entries) {
          evals[t] = ev;
          initial[t] = ini;
        }
        setSheet({ status: "ready", evals, initial, error: "" });
        setGrades(initial);
      } catch (e) {
        if (!off)
          setSheet({ ...EMPTY_SHEET, status: "error", error: e.message });
      }
    })();
    return () => {
      off = true;
    };
  }, [
    boot.status,
    classeNom,
    matId,
    niveau,
    filiere,
    specialite,
    groupe,
    reloadKey,
  ]);

  const chooseClass = (i) => {
    setGroupes({}); // le groupe est effacé quand niveau / filière / spécialité changent
    setCi(i);
    setMi(0);
    setSaved(false);
    setQ("");
    setImportMsg(null);
  };
  const chooseFiliere = (nextFiliere) => {
    const exact = classes.findIndex(
      (c) =>
        c.filiere === nextFiliere &&
        c.niveau === niveau &&
        c.specialite === specialite,
    );
    const sameLevel =
      exact !== -1
        ? exact
        : classes.findIndex(
            (c) => c.filiere === nextFiliere && c.niveau === niveau,
          );
    const first =
      sameLevel !== -1
        ? sameLevel
        : classes.findIndex((c) => c.filiere === nextFiliere);
    if (first !== -1) chooseClass(first);
  };
  const chooseNiveau = (nextNiveau) => {
    const exact = classes.findIndex(
      (c) =>
        c.filiere === filiere &&
        c.niveau === nextNiveau &&
        c.specialite === specialite,
    );
    const first =
      exact !== -1
        ? exact
        : classes.findIndex(
            (c) => c.filiere === filiere && c.niveau === nextNiveau,
          );
    if (first !== -1) chooseClass(first);
  };
  const chooseSection = (nextSpecialite) => {
    const idx = classes.findIndex(
      (c) =>
        c.filiere === filiere &&
        c.niveau === niveau &&
        c.specialite === nextSpecialite,
    );
    if (idx !== -1) chooseClass(idx);
  };
  const chooseGroupe = (g) => {
    if (!classeNom) return;
    setGroupes((prev) => ({ ...prev, [classeNom]: trim(g) }));
    setSaved(false);
    setQ("");
    setImportMsg(null);
  };
  const chooseMat = (j) => {
    setMi(j);
    setSaved(false);
    setImportMsg(null);
  };

  const setGrade = (i, t, value) => {
    const s = etudiants[i];
    if (!s || saving) return;
    setGrades((g) => ({ ...g, [t]: { ...g[t], [s.id]: value } }));
    setSaved(false);
    setSaveError("");
  };

  /* Lignes + validation (chaque note entre 0 et le barème de l'évaluation, sinon le service refuse) */
  const baremeOf = (t) => Number(sheet.evals[t]?.bareme) || DEFAULT_BAREME;
  let invalidCount = 0;
  let filledCount = 0;
  const allRows = etudiants.map((s, i) => {
    const cells = types.map((t) => {
      const raw = grades[t]?.[s.id] ?? "";
      const filled = trim(raw) !== "";
      const num = toNum(raw);
      const bareme = baremeOf(t);
      const bad = filled && (Number.isNaN(num) || num < 0 || num > bareme);
      const ok = filled && !bad;
      if (filled) filledCount++;
      if (bad) invalidCount++;
      return {
        t,
        raw,
        num,
        bareme,
        v20: ok ? (num / bareme) * 20 : null,
        bad,
        ok,
      };
    });
    const oks = cells.filter((c) => c.ok);
    const moy = oks.length
      ? oks.reduce((a, c) => a + c.v20, 0) / oks.length
      : null;
    const one = cells.find((c) => c.t === focusT);
    const score = focusT === "Moyenne" ? moy : one && one.ok ? one.v20 : null;
    const nom = nomComplet(s);
    return {
      i,
      id: s.id,
      nom,
      cells,
      moy,
      score,
      ok: score !== null,
      cat: score !== null ? catOf(score) : null,
      moyCat: moy !== null ? catOf(moy) : null,
      init: initiales(nom),
    };
  });

  /* Statistiques de la classe (sur le type analysé) */
  const valid = allRows
    .filter((r) => r.ok)
    .map((r) => ({ v: r.score, nom: r.nom }));
  const n = valid.length;
  const high = valid.filter((x) => x.v >= 15).length;
  const mid = valid.filter((x) => x.v >= 10 && x.v < 15).length;
  const low = valid.filter((x) => x.v < 10).length;
  const pctHigh = n ? Math.round((high / n) * 100) : 0;
  const pctMid = n ? Math.round((mid / n) * 100) : 0;
  const pctLow = n ? Math.max(0, 100 - pctHigh - pctMid) : 0;
  const avg = n ? valid.reduce((s, x) => s + x.v, 0) / n : 0;
  const best = n ? valid.reduce((a, x) => (x.v > a.v ? x : a)) : null;
  const worst = n ? valid.reduce((a, x) => (x.v < a.v ? x : a)) : null;

  const total = etudiants.length * types.length;
  const totalEtudiants = etudiants.length; // étudiants du groupe sélectionné
  const nonLusMsgs = Object.values(messages)
    .flat()
    .filter((m) => m.de === "etudiant" && !m.lu).length;
  const subLabel =
    focusT === "Moyenne" ? "moyenne sur 20" : `${focusLabel} sur 20`;

  /* États d'affichage */
  let bootEtat = { kind: "ready", message: "" };
  if (boot.status === "loading")
    bootEtat = {
      kind: "loading",
      message: "Chargement de vos classes et matières…",
    };
  else if (boot.status === "error")
    bootEtat = { kind: "error", message: boot.error };
  else if (!classes.length)
    bootEtat = {
      kind: "empty",
      message:
        "Aucune matière ne vous est affectée pour le moment. Contactez l'administration.",
    };

  let etat = { kind: "ready", message: "" };
  if (sheet.status === "error") etat = { kind: "error", message: sheet.error };
  else if (studentsCur.status === "error")
    etat = { kind: "error", message: studentsCur.error };
  else if (groupesCur.status === "error")
    etat = { kind: "error", message: groupesCur.error };
  else if (!groupe && groupesCur.status === "loading")
    etat = { kind: "loading", message: "Chargement des groupes…" };
  else if (!groupe && groupesCur.list.length === 0)
    etat = {
      kind: "empty",
      message: `Aucun groupe avec des étudiants actifs et approuvés pour la classe « ${classeNom} ».`,
    };
  else if (!groupe)
    etat = {
      kind: "empty",
      message: `Sélectionnez le groupe de la classe « ${classeNom} » pour afficher ses étudiants.`,
    };
  else if (sheet.status !== "ready" || studentsCur.status !== "ready")
    etat = {
      kind: "loading",
      message: "Chargement des étudiants et des notes…",
    };
  else if (!etudiants.length)
    etat = {
      kind: "empty",
      message: `Aucun étudiant actif et approuvé dans le groupe « ${groupe} » de la classe « ${classeNom} ».`,
    };
  const ready = etat.kind === "ready";

  const dirty = types.some((t) =>
    etudiants.some(
      (s) => trim(grades[t]?.[s.id]) !== trim(sheet.initial[t]?.[s.id]),
    ),
  );
  const canSave = ready && !saving && invalidCount === 0 && dirty;
  const canPdf = ready && !saving && invalidCount === 0 && filledCount > 0;
  const locked = saving; // champs désactivés pendant l'enregistrement

  /* ---- Enregistrement : crée l'évaluation de chaque type si besoin, puis saisirNotesEnMasse ---- */
  // Retourne { evals, failed } : les évaluations (avec leurs IDs) créées/mises à jour
  // et la liste des types qui ont échoué. Permet à soumettreAdmin de connaître les IDs
  // sans attendre la mise à jour asynchrone de sheet.
  const enregistrer = async () => {
    if (!canSave) return { evals: { ...sheet.evals }, failed: [] };
    setSaving(true);
    setSaved(false);
    setSaveError("");
    const evals = { ...sheet.evals };
    const initial = { ...sheet.initial };
    const failed = [];
    let count = 0;

    for (const t of types) {
      const cur = grades[t] || {};
      const ini = sheet.initial[t] || {};
      if (!etudiants.some((s) => trim(cur[s.id]) !== trim(ini[s.id]))) continue;
      try {
        let ev = evals[t];
        if (!ev) {
          const now = new Date();
          const r = await creerEvaluation({
            matiereId: mat.id,
            titre: `${TYPE_LABEL[t]} ${mat.nom}`.slice(0, 100),
            typeEvaluation: t,
            bareme: DEFAULT_BAREME,
            coefficient: mat.coef > 0 ? mat.coef : 1,
            niveau,
            filiere,
            specialite,
            groupe,
            dateEvaluation: isoDate(now),
            semestre: semestreDe(now),
            anneeUniversitaire: anneeUniversitaire(now),
          });
          ev = r.evaluation;
          evals[t] = ev; // mémorisée : un nouvel essai ne la recrée pas
        }
        // Notes remplies + notes précédemment enregistrées que l'on efface (valeur "")
        const notes = etudiants
          .filter((s) => trim(cur[s.id]) !== "" || trim(ini[s.id]) !== "")
          .map((s) => ({
            etudiantId: s.id,
            valeur: trim(cur[s.id]).replace(",", "."),
          }));
        await saisirNotesEnMasse({ evaluationId: ev.id, notes });
        const init = {};
        for (const x of notes) init[x.etudiantId] = x.valeur;
        initial[t] = init;
        count += notes.filter((x) => x.valeur !== "").length;
      } catch (e) {
        failed.push(`${TYPE_LABEL[t]} : ${e.message}`);
      }
    }

    setSheet((s) => ({ ...s, evals, initial }));
    setSavedCount(count);
    if (failed.length)
      setSaveError(`Enregistrement incomplet. ${failed.join(" · ")}`);
    else setSaved(true);
    setSaving(false);
    return { evals, failed };
  };

  /* ---- PDF local (jsPDF) : généré à partir des notes affichées, rien n'est envoyé ---- */
  const lignes = allRows.map((r) => ({
    nom: r.nom,
    notes: Object.fromEntries(
      r.cells.map((c) => [TYPE_LABEL[c.t], c.ok ? c.v20 : null]),
    ),
    moy: r.moy,
  }));
  const telechargerPdf = () =>
    genererPdfNotes({
      classe: cls.nom,
      matiere: mat.nom,
      coef: mat.coef,
      types: types.map((t) => TYPE_LABEL[t]),
      lignes,
      enseignant: getNomAffiche(),
    }).telecharger();

  const soumettreAdmin = async () => {
    if (!canPdf) return;
    // Si des notes ont été modifiées mais non enregistrées, on les enregistre
    // d'abord : la soumission ne doit pas porter sur des notes non persistées.
    // enregistrer() renvoie les évaluations (avec IDs) synchrones, sans attendre
    // la mise à jour asynchrone de sheet.
    let currentEvals = sheet.evals;
    if (dirty) {
      const result = await enregistrer();
      currentEvals = result.evals;
      if (result.failed.length) {
        setSaveError(`Soumission annulée : enregistrement incomplet. ${result.failed.join(" · ")}`);
        return;
      }
    }
    // Récupère les IDs des évaluations chargées (DS, TP, EXAMEN) pour les soumettre.
    const evaluationIds = types
      .map((t) => currentEvals[t]?.id)
      .filter((id) => Number.isInteger(id) && id > 0);
    if (evaluationIds.length === 0) {
      setSubmittedMsg("Aucune évaluation à soumettre. Enregistrez d'abord vos notes.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const r = await envoyerSoumission({ evaluationIds });
      setSubmittedMsg(
        `Relevé ${cls.nom} · ${mat.nom} transmis à l'administration (${r.submitted} évaluation(s) soumise(s)).`,
      );
    } catch (e) {
      setSaveError(`Soumission impossible : ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const exporterCsv = () => {
    if (!ready) return;
    const escCsv = (val) => {
      const s = String(val ?? "");
      return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = ["etudiant", ...types.map((t) => TYPE_LABEL[t]), "Moyenne"];
    const csvRows = [
      header.map(escCsv).join(";"),
      ...allRows.map((r) =>
        [
          r.nom,
          ...r.cells.map((c) => c.raw || ""),
          r.moy !== null ? fmt(r.moy) : "",
        ]
          .map(escCsv)
          .join(";"),
      ),
    ];
    const blob = new Blob([`\uFEFF${csvRows.join("\r\n")}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Notes_${String(cls.nom).replace(/[^\w-]+/g, "_")}_${String(mat.nom).replace(/[^\w-]+/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ringBackground = n
    ? `conic-gradient(${HIGH} 0 ${pctHigh}%, ${MID} ${pctHigh}% ${pctHigh + pctMid}%, ${LOW} ${pctHigh + pctMid}% 100%)`
    : "rgba(255,255,255,0.6)";

  let insight;
  if (!n) insight = "Saisissez des notes pour voir l'analyse de la classe.";
  else if (pctLow >= 30)
    insight = `Attention : ${pctLow} % des étudiants sont sous 10/20. Un point de rattrapage peut être utile.`;
  else if (pctHigh >= 40)
    insight = `Belle dynamique : ${pctHigh} % de la classe dépasse 15/20.`;
  else insight = "La classe se concentre dans la zone moyenne, entre 10 et 15.";

  const levels = [
    {
      label: "Élevé",
      range: "15 et plus",
      color: HIGH,
      pct: pctHigh,
      count: high,
    },
    { label: "Moyen", range: "10 à 14,9", color: MID, pct: pctMid, count: mid },
    {
      label: "Faible",
      range: "moins de 10",
      color: LOW,
      pct: pctLow,
      count: low,
    },
  ];

  /* ---- Import CSV : colonnes « etudiant » puis les types (TP, DS, Examen) ---- */
  const importCsv = async (file) => {
    if (!ready || saving) return;
    const table = parseCsv(await file.text());
    if (table.length < 2) {
      setImportMsg({
        kind: "alert",
        text: "Fichier vide ou sans ligne de données.",
      });
      return;
    }
    const [head, ...data] = table;
    const colType = head.map((h) =>
      types.find((t) => norm(t) === norm(h) || norm(TYPE_LABEL[t]) === norm(h)),
    );
    if (!colType.some(Boolean)) {
      setImportMsg({
        kind: "alert",
        text: `Aucune colonne reconnue. Colonnes attendues : etudiant, ${types.map((t) => TYPE_LABEL[t]).join(", ")}.`,
      });
      return;
    }
    const byName = new Map();
    for (const s of etudiants) {
      const k = nomComplet(s); // numéro étudiant
      if (trim(k)) byName.set(norm(k), s);
    }
    const patch = Object.fromEntries(types.map((t) => [t, {}]));
    let done = 0;
    const unknown = [];
    data.forEach((cells) => {
      const s = byName.get(norm(cells[0]));
      if (!s) {
        unknown.push(cells[0]);
        return;
      }
      colType.forEach((t, c) => {
        if (c === 0 || !t || !trim(cells[c])) return;
        patch[t][s.id] = String(cells[c]).replace(",", ".");
        done++;
      });
    });
    setGrades((g) => {
      const out = { ...g };
      for (const t of types) out[t] = { ...g[t], ...patch[t] };
      return out;
    });
    setSaved(false);
    setImportMsg({
      kind: unknown.length ? "alert" : "notice",
      text:
        `${done} notes lues dans le fichier pour ${cls.nom} · ${mat.nom} (pas encore enregistrées : cliquez sur « Enregistrer les notes »).` +
        (unknown.length
          ? ` Étudiants non reconnus : ${unknown.join(", ")}.`
          : ""),
    });
  };

  const value = {
    // données réelles
    classes,
    bootEtat,
    etat,
    reload,
    // sélection
    ci: ciSafe,
    mi: miSafe,
    cls,
    mat,
    filiere: filiere || "",
    niveau: niveau || "",
    specialite: specialite || "",
    filieres,
    niveaux,
    sections,
    types,
    focusT,
    focusLabel,
    setFocus,
    chooseClass,
    chooseFiliere,
    chooseNiveau,
    chooseSection,
    chooseMat,
    groupe,
    chooseGroupe,
    groupesDisponibles: groupesCur.list, // [{ groupe, nombreEtudiants }]
    groupesEtat: { status: groupesCur.status, error: groupesCur.error },
    // notes
    allRows,
    setGrade,
    invalidCount,
    filledCount,
    total,
    canSave,
    canPdf,
    saving,
    saved,
    savedCount,
    saveError,
    enregistrer,
    q,
    setQ,
    importMsg,
    importCsv,
    locked,
    // PDF & export local
    telechargerPdf,
    soumettreAdmin,
    submittedMsg,
    exporterCsv,
    ready,
    // analyse
    n,
    avg,
    best,
    worst,
    pctHigh,
    pctMid,
    pctLow,
    levels,
    insight,
    subLabel,
    ringBackground,
    // divers
    totalEtudiants,
    messages,
    setMessages,
    nonLusMsgs,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}