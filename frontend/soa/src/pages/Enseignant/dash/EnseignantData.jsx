import { createContext, useContext, useState } from "react";
import { getNomAffiche } from "../../../esbClient";
import { useSoumissions, envoyerSoumission, STATUT } from "../utils/soumissions";
import { genererPdfNotes } from "../utils/pdfNotes";

export const BASE = "/enseignant"; // chemin de base des routes

/* ---------- Couleurs des trois niveaux ---------- */
export const HIGH = "#4B3F8F"; // élevé : 15 et plus
export const MID = "#8DB9F0";  // moyen : 10 à 14,9
export const LOW = "#F08F6B";  // faible : moins de 10

/* ---------- Données d'exemple (à remplacer par vos appels API) ---------- */
// Plus tard : GET /enseignants/{id}/affectations
export const CLASSES = [
  {
    nom: "GL2-A",
    mats: [
      { nom: "Services Web et SOA", coef: 2, types: ["TP", "DS", "Examen"] },
      { nom: "Bases de données", coef: 3, types: ["TD", "TP", "DS", "Examen"] },
    ],
    students: ["Amine B.", "Asma C.", "Bilel D.", "Chaima E.", "Dhia F.", "Eya G.", "Farouk H.", "Ghada J."],
  },
  {
    nom: "GL2-B",
    mats: [{ nom: "Services Web et SOA", coef: 2, types: ["TP", "DS", "Examen"] }],
    students: ["Hamza K.", "Ines L.", "Jawher M.", "Khaled N.", "Lina O.", "Mehdi P.", "Nour R.", "Omar S."],
  },
  {
    nom: "GL3-A",
    mats: [{ nom: "Bases de données", coef: 3, types: ["TD", "DS", "Examen"] }],
    students: ["Rim T.", "Sami U.", "Takwa V.", "Wassim W.", "Yassine X.", "Yosr Y.", "Zied Z.", "Meriem Q."],
  },
];

// Messages de démonstration, rangés par « classe|étudiant ». Plus tard : GET /messages
const ilYa = (min) => new Date(Date.now() - min * 60000).toISOString();
const DEMO_MESSAGES = {
  "GL2-A|Asma C.": [{ id: "d1", de: "etudiant", texte: "Bonjour, je n’ai pas bien compris ma note de TP. Pouvez-vous m’expliquer ?", matiere: "Services Web et SOA", date: ilYa(35), lu: false }],
  "GL2-A|Dhia F.": [{ id: "d2", de: "etudiant", texte: "Bonjour, serait-il possible d’avoir un rendez-vous cette semaine ?", date: ilYa(180), lu: false }],
  "GL2-B|Nour R.": [{ id: "d3", de: "etudiant", texte: "Merci pour la correction du DS !", matiere: "Services Web et SOA", date: ilYa(1500), lu: true }],
};

/* ---------- Utilitaires ---------- */
const hash = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
};
// Notes de départ pour la démo (le dernier étudiant reste vide)
const makeDefaults = (key, types, n) =>
  Array.from({ length: n }, (_, i) =>
    Object.fromEntries(
      types.map((t) => [t, i === n - 1 ? "" : String(5 + ((hash(key + t) + i * 7) % 29) / 2)]),
    ),
  );
const toNum = (raw) => parseFloat(String(raw).replace(",", "."));
export const fmt = (v) => (Math.round(v * 100) / 100).toString().replace(".", ",");
const catOf = (v) => {
  if (v >= 15) return { label: "Élevé", color: HIGH };
  if (v >= 10) return { label: "Moyen", color: MID };
  return { label: "Faible", color: LOW };
};
export const plural = (k) => `${k} ${k > 1 ? "étudiants" : "étudiant"}`;
export const TYPE_LABEL = { TP: "TP", TD: "TD", DS: "DS", Examen: "Examen" };

/* ---------- Import CSV ---------- */
const norm = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const parseCsv = (text) => {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = lines[0].includes(";") ? ";" : ",";
  return lines.map((l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, "")));
};

/* ---------- Contexte partagé entre les pages ---------- */
const Ctx = createContext(null);
export const useEnseignant = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useEnseignant doit être utilisé dans <EnseignantLayout> (vérifiez vos routes).");
  return ctx;
};

export function EnseignantProvider({ children }) {
  const [ci, setCi] = useState(0);
  const [mi, setMi] = useState(0);
  const [focus, setFocus] = useState("Moyenne"); // type analysé : Moyenne, TP, TD, DS ou Examen
  const [grades, setGrades] = useState({});
  const [saved, setSaved] = useState(false);
  const [q, setQ] = useState("");
  const [importMsg, setImportMsg] = useState(null);
  const [messages, setMessages] = useState(DEMO_MESSAGES);
  const soumissions = useSoumissions();

  const cls = CLASSES[ci];
  const mat = cls.mats[Math.min(mi, cls.mats.length - 1)];
  const types = mat.types;
  const focusT = focus === "Moyenne" || types.includes(focus) ? focus : "Moyenne";
  const key = `${ci}|${mi}`;
  const current = grades[key] ?? makeDefaults(key, types, cls.students.length);

  /* ---------- État de l'envoi à l'administration ---------- */
  const soumission =
    soumissions
      .filter((s) => s.classe === cls.nom && s.matiere === mat.nom)
      .sort((a, b) => b.envoyeLe.localeCompare(a.envoyeLe))[0] ?? null;
  // En attente ou validé : la saisie est verrouillée. Refusé : l'enseignant peut corriger.
  const locked = soumission?.statut === STATUT.ATTENTE || soumission?.statut === STATUT.VALIDE;

  const chooseClass = (i) => { setCi(i); setMi(0); setSaved(false); setQ(""); setImportMsg(null); };
  const chooseMat = (j) => { setMi(j); setSaved(false); setImportMsg(null); };

  const setGrade = (i, t, value) => {
    if (locked) return;
    const next = current.map((g, idx) => (idx === i ? { ...g, [t]: value } : g));
    setGrades({ ...grades, [key]: next });
    setSaved(false);
  };

  /* Lignes + validation (règle de gestion : chaque note entre 0 et 20, sinon refus 400) */
  let invalidCount = 0;
  let filledCount = 0;
  const payload = []; // ce qui part vers POST /notes
  const allRows = cls.students.map((nom, i) => {
    const cells = types.map((t) => {
      const raw = current[i][t];
      const filled = String(raw).trim() !== "";
      const num = toNum(raw);
      const bad = filled && (Number.isNaN(num) || num < 0 || num > 20);
      const ok = filled && !bad;
      if (filled) filledCount++;
      if (bad) invalidCount++;
      if (ok) payload.push({ etudiant: nom, matiere: mat.nom, type: t, note: num });
      return { t, raw, num, bad, ok };
    });
    const oks = cells.filter((c) => c.ok);
    const moy = oks.length ? oks.reduce((s, c) => s + c.num, 0) / oks.length : null;
    const one = cells.find((c) => c.t === focusT);
    const score = focusT === "Moyenne" ? moy : one && one.ok ? one.num : null;
    const [a, b] = nom.split(" ");
    return {
      i, nom, cells, moy, score,
      ok: score !== null,
      cat: score !== null ? catOf(score) : null,
      moyCat: moy !== null ? catOf(moy) : null,
      init: (a[0] || "") + (b ? b[0] : ""),
    };
  });

  /* Statistiques de la classe (sur le type analysé) */
  const valid = allRows.filter((r) => r.ok).map((r) => ({ v: r.score, nom: r.nom }));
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

  const total = cls.students.length * types.length;
  const nonLusMsgs = Object.values(messages).flat().filter((m) => m.de === "etudiant" && !m.lu).length;
  const canSave = invalidCount === 0 && filledCount > 0;
  const subLabel = focusT === "Moyenne" ? "moyenne sur 20" : `${focusT} sur 20`;
  const totalEtudiants = CLASSES.reduce((s, c) => s + c.students.length, 0);

  /* ---------- Envoi du relevé (PDF) à l'administration ---------- */
  const restantes = total - filledCount;
  const canSend = !locked && invalidCount === 0 && restantes === 0;

  const lignes = allRows.map((r) => ({
    nom: r.nom,
    notes: Object.fromEntries(r.cells.map((c) => [c.t, c.ok ? c.num : null])),
    moy: r.moy,
  }));
  const construirePdf = () =>
    genererPdfNotes({ classe: cls.nom, matiere: mat.nom, coef: mat.coef, types, lignes, enseignant: getNomAffiche() });

  const envoyerAdmin = () => {
    if (!canSend) return;
    if (!window.confirm(`Envoyer le relevé de ${cls.nom} · ${mat.nom} à l'administration ?\nLa saisie sera verrouillée jusqu'à sa décision.`)) return;
    const { dataUri } = construirePdf();
    envoyerSoumission({
      classe: cls.nom, matiere: mat.nom, coef: mat.coef, types, lignes,
      pdf: dataUri, enseignant: getNomAffiche(),
    });
    setSaved(false);
    setImportMsg(null);
  };
  const telechargerPdf = () => construirePdf().telecharger();

  const ringBackground = n
    ? `conic-gradient(${HIGH} 0 ${pctHigh}%, ${MID} ${pctHigh}% ${pctHigh + pctMid}%, ${LOW} ${pctHigh + pctMid}% 100%)`
    : "rgba(255,255,255,0.6)";

  let insight;
  if (!n) insight = "Saisissez des notes pour voir l’analyse de la classe.";
  else if (pctLow >= 30)
    insight = `Attention : ${pctLow} % des étudiants sont sous 10/20. Un point de rattrapage peut être utile.`;
  else if (pctHigh >= 40) insight = `Belle dynamique : ${pctHigh} % de la classe dépasse 15/20.`;
  else insight = "La classe se concentre dans la zone moyenne, entre 10 et 15.";

  const levels = [
    { label: "Élevé", range: "15 et plus", color: HIGH, pct: pctHigh, count: high },
    { label: "Moyen", range: "10 à 14,9", color: MID, pct: pctMid, count: mid },
    { label: "Faible", range: "moins de 10", color: LOW, pct: pctLow, count: low },
  ];

  /* Import CSV : colonnes « etudiant » puis les types de la matière */
  const importCsv = async (file) => {
    if (locked) return;
    const table = parseCsv(await file.text());
    if (table.length < 2) {
      setImportMsg({ kind: "alert", text: "Fichier vide ou sans ligne de données." });
      return;
    }
    const [head, ...data] = table;
    const colType = head.map((h) => types.find((t) => norm(t) === norm(h)));
    if (!colType.some(Boolean)) {
      setImportMsg({ kind: "alert", text: `Aucune colonne reconnue. Colonnes attendues : etudiant, ${types.join(", ")}.` });
      return;
    }
    const next = current.map((g) => ({ ...g }));
    let done = 0;
    const unknown = [];
    data.forEach((cells) => {
      const idx = cls.students.findIndex((st) => norm(st) === norm(cells[0]));
      if (idx < 0) { unknown.push(cells[0]); return; }
      colType.forEach((t, c) => {
        if (c === 0 || !t || !String(cells[c] ?? "").trim()) return;
        next[idx][t] = String(cells[c]).replace(",", ".");
        done++;
      });
    });
    setGrades({ ...grades, [key]: next });
    setSaved(false);
    setImportMsg({
      kind: unknown.length ? "alert" : "notice",
      text: `${done} notes importées pour ${cls.nom} · ${mat.nom}.` + (unknown.length ? ` Étudiants non reconnus : ${unknown.join(", ")}.` : ""),
    });
  };

  const value = {
    // sélection
    ci, mi, cls, mat, types, focusT, setFocus, chooseClass, chooseMat,
    // notes
    allRows, setGrade, invalidCount, filledCount, payload, total, canSave,
    saved, setSaved, q, setQ, importMsg, importCsv,
    // envoi à l'administration
    soumission, locked, restantes, canSend, envoyerAdmin, telechargerPdf,
    // analyse
    n, avg, best, worst, pctHigh, pctMid, pctLow, levels, insight, subLabel, ringBackground,
    // divers
    totalEtudiants, messages, setMessages, nonLusMsgs,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}