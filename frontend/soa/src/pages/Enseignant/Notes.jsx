import { useCallback, useEffect, useMemo, useState } from "react";
import "./Notes.css";
// Chemins relatifs à src/pages/Enseignant/ : à ajuster si Notes.jsx est ailleurs.
import { consulterProfil, getIdUtilisateur, getRole } from "../../esbClient";
import { listerEtudiantsParGroupe } from "../../etudiantsClient";
import { matieresParEnseignant } from "../../matiereClient";
import {
  creerEvaluation,
  listerEvaluations,
  obtenirNotesParEvaluation,
  saisirNotesEnMasse,
} from "../../notesClient";

// label = texte affiché ; value = typeEvaluation du WSDL notes (DS | EXAMEN | TP | ORAL)
const TYPES = [
  { label: "DS", value: "DS" },
  { label: "Examen", value: "EXAMEN" },
  { label: "TP", value: "TP" },
];

// La page note sur 20 : barème utilisé quand l'évaluation doit être créée.
const DEFAULT_BAREME = 20;

/* ---------- Correspondance matière -> classe ---------- */
// ⚠ À CONFIRMER : le service matière décrit une classe par niveau + filière + spécialité,
// alors que l'étudiant (authentication-service) porte une chaîne libre `classe`.
// Aucun fichier fourni ne fixe le lien entre les deux. Adaptez cette fonction pour qu'elle
// renvoie EXACTEMENT la valeur stockée dans Utilisateur.classe (ex. "GL2-A").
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

/* ---------- Couleurs des trois niveaux ---------- */
const HIGH = "#4B3F8F"; // élevé  : 15 et plus
const MID = "#8DB9F0"; // moyen  : 10 à 14,9
const LOW = "#F08F6B"; // faible : moins de 10

/* ---------- Utilitaires ---------- */
// Le service étudiants ne renvoie que des données académiques (l'identité reste dans
// l'Authentication Service) : un étudiant est identifié par son numéro étudiant.
const nomComplet = (e) => e.numeroEtudiant || `#${e.id}`;
const initiales = (nom) => String(nom).slice(0, 2).toUpperCase();
const fmt = (v) => (Math.round(v * 100) / 100).toString().replace(".", ",");
const catOf = (v) => {
  if (v >= 15) return { label: "Élevé", color: HIGH };
  if (v >= 10) return { label: "Moyen", color: MID };
  return { label: "Faible", color: LOW };
};
const plural = (k) => `${k} ${k > 1 ? "étudiants" : "étudiant"}`;

/* ---------- Icônes ---------- */
const Svg = ({
  children,
  size = 20,
  fill = "none",
  stroke = "#2A2D5E",
  sw = 1.8,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={fill}
    stroke={stroke}
    strokeWidth={sw}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

/* ---------- Groupe de la classe (saisi par l'enseignant, appliqué à la validation) ---------- */
// À monter avec key={nom de la classe} pour réinitialiser la saisie au changement de classe.
function GroupeField({ value, onCommit }) {
  const [draft, setDraft] = useState(value);
  const commit = () => {
    const v = draft.trim();
    setDraft(v);
    if (v !== value) onCommit(v);
  };
  return (
    <label className="field narrow">
      Groupe
      <input
        type="text"
        value={draft}
        maxLength={10}
        autoComplete="off"
        placeholder="Groupe"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
        }}
      />
    </label>
  );
}

/* ---------- Application ---------- */
export default function Notes({ onLogout }) {
  const [boot, setBoot] = useState({ status: "loading", error: "" });
  const [matieres, setMatieres] = useState([]);
  const [ci, setCi] = useState(0);
  const [mi, setMi] = useState(0);
  const [type, setType] = useState(TYPES[0].value);
  const [groupes, setGroupes] = useState({}); // { [nomClasse]: groupe saisi par l'enseignant }
  const [studentsState, setStudents] = useState({
    key: "",
    status: "idle",
    list: [],
    error: "",
  });
  const [sheet, setSheet] = useState({
    status: "idle",
    evaluation: null,
    initial: {},
    error: "",
  });
  const [grades, setGrades] = useState({}); // { [etudiantId]: texte saisi }
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [q, setQ] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  /* ---- 1. Matières de l'enseignant (matiere-service) -> classes ---- */
  useEffect(() => {
    let off = false;
    setBoot({ status: "loading", error: "" });
    (async () => {
      try {
        if (getRole() !== "enseignant") {
          throw new Error("Cette page est réservée aux enseignants.");
        }
        let id = getIdUtilisateur();
        if (!id) id = (await consulterProfil())?.idUtilisateur || 0;
        if (!id)
          throw new Error(
            "Identifiant utilisateur introuvable : reconnectez-vous.",
          );
        const r = await matieresParEnseignant(id);
        if (off) return;
        setMatieres(r.matieres);
        setBoot({ status: "ready", error: "" });
      } catch (e) {
        if (!off) setBoot({ status: "error", error: e.message });
      }
    })();
    return () => {
      off = true;
    };
  }, [reloadKey]);

  // Une classe = un groupe de matières partageant le même libellé de classe
  const CLASSES = useMemo(() => {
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
      map
        .get(nom)
        .mats.push({ id: m.id, nom: m.nom_matiere, coef: m.coefficient });
    }
    return [...map.values()].sort((a, b) => a.nom.localeCompare(b.nom));
  }, [matieres]);

  const ciSafe = Math.min(ci, Math.max(0, CLASSES.length - 1));
  const cls = CLASSES[ciSafe];
  const miSafe = cls ? Math.min(mi, cls.mats.length - 1) : 0;
  const mat = cls?.mats[miSafe];
  const classeNom = cls?.nom;
  const matId = mat?.id;
  const niveau = cls?.niveau;
  const filiere = cls?.filiere;
  const specialite = cls?.specialite;
  const groupe = (classeNom && groupes[classeNom]) || "";
  const typeLabel = TYPES.find((t) => t.value === type)?.label ?? type;

  /* ---- 2. Étudiants du groupe (etudiants-service : actifs et APPROUVES) ---- */
  const studentsKey = `${classeNom}|${groupe}`;
  useEffect(() => {
    if (!classeNom || !groupe) return;
    let off = false;
    setStudents({ key: studentsKey, status: "loading", list: [], error: "" });
    listerEtudiantsParGroupe({ niveau, filiere, specialite, groupe })
      .then((list) => {
        if (off) return;
        list.sort((a, b) => nomComplet(a).localeCompare(nomComplet(b)));
        setStudents({ key: studentsKey, status: "ready", list, error: "" });
      })
      .catch(
        (e) =>
          !off &&
          setStudents({
            key: studentsKey,
            status: "error",
            list: [],
            error: e.message,
          }),
      );
    return () => {
      off = true;
    };
  }, [classeNom, niveau, filiere, specialite, groupe, studentsKey, reloadKey]);

  // Résultat valable uniquement pour la classe + le groupe actuellement sélectionnés
  const students =
    studentsState.key === studentsKey
      ? studentsState
      : { status: groupe ? "loading" : "idle", list: [], error: "" };

  const chooseGroupe = (g) => {
    if (!classeNom) return;
    setGroupes((prev) => ({ ...prev, [classeNom]: g.trim() }));
    setSaved(false);
    setQ("");
  };

  /* ---- 3. Évaluation (classe + matière + type) et ses notes (notes-service) ---- */
  useEffect(() => {
    if (!classeNom || !matId) return;
    let off = false;
    setSheet({ status: "loading", evaluation: null, initial: {}, error: "" });
    setGrades({});
    setSaved(false);
    setSaveError("");
    (async () => {
      try {
        const l = await listerEvaluations({
          matiereId: matId,
          niveau,
          filiere,
          specialite,
          groupe,
          typeEvaluation: type,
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
        if (off) return;
        setSheet({ status: "ready", evaluation, initial, error: "" });
        setGrades(initial);
      } catch (e) {
        if (!off)
          setSheet({
            status: "error",
            evaluation: null,
            initial: {},
            error: e.message,
          });
      }
    })();
    return () => {
      off = true;
    };
  }, [classeNom, matId, niveau, filiere, specialite, groupe, type, reloadKey]);

  const bareme = Number(sheet.evaluation?.bareme) || DEFAULT_BAREME;

  const setGrade = (id, value) => {
    setGrades((g) => ({ ...g, [id]: value }));
    setSaved(false);
    setSaveError("");
  };

  /* Lignes + validation (note entre 0 et le barème, sinon le service refuse) */
  let invalidCount = 0;
  const valid = [];
  const allRows = students.list.map((s, i) => {
    const raw = grades[s.id] ?? "";
    const filled = String(raw).trim() !== "";
    const num = parseFloat(String(raw).replace(",", "."));
    const bad = filled && (Number.isNaN(num) || num < 0 || num > bareme);
    const ok = filled && !bad;
    const v20 = ok ? (num / bareme) * 20 : 0; // catégories et stats toujours sur 20
    const nom = nomComplet(s);
    if (bad) invalidCount++;
    if (ok) valid.push({ v: v20, nom });
    return {
      i,
      id: s.id,
      nom,
      raw,
      num: v20,
      ok,
      bad,
      filled,
      cat: ok ? catOf(v20) : null,
      init: initiales(nom),
    };
  });

  const query = q.trim().toLowerCase();
  const rows = allRows.filter(
    (r) => !query || r.nom.toLowerCase().includes(query),
  );

  /* Statistiques de la classe */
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

  const filledCount = allRows.filter((r) => r.filled).length;
  const total = students.list.length;

  // État d'affichage de la zone de saisie
  const loadError = students.error || sheet.error;
  let status = "ready";
  if (students.status === "error" || sheet.status === "error") status = "error";
  else if (!groupe) status = "no-groupe";
  else if (students.status !== "ready" || sheet.status !== "ready")
    status = "loading";
  else if (total === 0) status = "no-students";
  const ready = status === "ready";

  const dirty = students.list.some(
    (s) =>
      String(grades[s.id] ?? "").trim() !==
      String(sheet.initial[s.id] ?? "").trim(),
  );
  const canSave = ready && !saving && invalidCount === 0 && dirty;

  /* ---- Enregistrement : crée l'évaluation si besoin, puis saisirNotesEnMasse ---- */
  const onSave = async () => {
    setSaving(true);
    setSaved(false);
    setSaveError("");
    try {
      let evaluation = sheet.evaluation;
      if (!evaluation) {
        const now = new Date();
        const r = await creerEvaluation({
          matiereId: mat.id,
          titre: `${typeLabel} ${mat.nom}`.slice(0, 100),
          typeEvaluation: type,
          bareme: DEFAULT_BAREME,
          coefficient: mat.coef > 0 ? mat.coef : 1,
          niveau,
          filiere,
          specialite,
          groupe,
          dateEvaluation: isoDate(now),
          dateEvaluation: isoDate(now),
          semestre: semestreDe(now),
          anneeUniversitaire: anneeUniversitaire(now),
        });
        evaluation = r.evaluation;
        // mémorisée tout de suite : un nouvel essai ne tentera pas de la recréer
        setSheet((s) => ({ ...s, evaluation }));
      }

      // Notes remplies + notes précédemment enregistrées que l'on efface (valeur "")
      const notes = students.list
        .filter(
          (s) =>
            String(grades[s.id] ?? "").trim() !== "" ||
            String(sheet.initial[s.id] ?? "").trim() !== "",
        )
        .map((s) => ({
          etudiantId: s.id,
          valeur: String(grades[s.id] ?? "")
            .trim()
            .replace(",", "."),
        }));

      await saisirNotesEnMasse({ evaluationId: evaluation.id, notes });

      const initial = {};
      for (const x of notes) initial[x.etudiantId] = x.valeur;
      setSheet({ status: "ready", evaluation, initial, error: "" });
      setSaved(true);
    } catch (e) {
      setSaveError(e.message);
    } finally {
      setSaving(false);
    }
  };

  /* ---- États plein écran : chargement, erreur, aucune matière ---- */
  const shell = (content) => (
    <div className="page">
      <div className="main">
        <section className="work">
          <article className="card glass saisie">
            {content}
            {onLogout && (
              <button type="button" className="btn-ghost" onClick={onLogout}>
                Déconnexion
              </button>
            )}
          </article>
        </section>
      </div>
    </div>
  );

  if (boot.status === "loading") {
    return shell(
      <p className="muted empty" role="status">
        Chargement de vos classes et matières…
      </p>,
    );
  }
  if (boot.status === "error") {
    return shell(
      <>
        <div role="alert" className="alert">
          {boot.error}
        </div>
        <button type="button" className="btn-outline" onClick={reload}>
          Réessayer
        </button>
      </>,
    );
  }
  if (!cls || !mat) {
    return shell(
      <p className="muted empty">
        Aucune matière ne vous est affectée pour le moment. Contactez
        l'administration.
      </p>,
    );
  }

  const ringBackground = n
    ? `conic-gradient(${HIGH} 0 ${pctHigh}%, ${MID} ${pctHigh}% ${pctHigh + pctMid}%, ${LOW} ${pctHigh + pctMid}% 100%)`
    : "rgba(255,255,255,0.6)";

  let insight;
  if (!n) insight = "Saisissez des notes pour voir l’analyse de la classe.";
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

  return (
    <div className="page">
      {/* ===== Rail d'icônes ===== */}
      <nav className="dock glass" aria-label="Navigation">
        <a href="#accueil" aria-label="Accueil" className="dock-link active">
          <Svg fill="#E9E8F8" stroke="#E9E8F8" sw={1.5}>
            <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />
          </Svg>
        </a>
        <a href="#classes" aria-label="Mes classes" className="dock-link">
          <Svg>
            <circle cx="9" cy="8" r="3.2" />
            <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
            <path d="M16 5.5a3 3 0 0 1 0 5.5M18 14.5c1.8.8 3 2.6 3 5.5" />
          </Svg>
        </a>
        <a href="#saisie" aria-label="Saisie des notes" className="dock-link">
          <Svg>
            <path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z" />
            <path d="M14 7l3 3" />
          </Svg>
        </a>
        <a href="#analyse" aria-label="Analyse" className="dock-link">
          <Svg>
            <path d="M5 20V11M12 20V5M19 20v-7" />
          </Svg>
        </a>
        <a href="#reglages" aria-label="Réglages" className="dock-link">
          <Svg>
            <circle cx="12" cy="12" r="3" />
            <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" />
          </Svg>
        </a>
      </nav>

      <div className="main">
        {/* ===== Barre de filtres : classe, matière, type ===== */}
        <header id="accueil" className="topbar">
          <span className="lock-pill glass-strong">
            <Svg size={16} stroke="#4B3F8F" sw={2}>
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </Svg>
            Affectées par l'administration
          </span>

          <div className="filters glass-strong">
            <label className="field">
              Classe
              <select
                value={ciSafe}
                onChange={(e) => {
                  setCi(+e.target.value);
                  setMi(0);
                  setQ("");
                }}
              >
                {CLASSES.map((c, i) => (
                  <option key={c.nom} value={i}>
                    {c.nom}
                    {i === ciSafe && students.status === "ready"
                      ? ` · ${students.list.length} étudiants`
                      : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Matière
              <select value={miSafe} onChange={(e) => setMi(+e.target.value)}>
                {cls.mats.map((m, j) => (
                  <option key={m.id} value={j}>
                    {m.nom}
                  </option>
                ))}
              </select>
            </label>
            <GroupeField key={cls.nom} value={groupe} onCommit={chooseGroupe} />
            <label className="field narrow">
              Type de note
              <select value={type} onChange={(e) => setType(e.target.value)}>
                {TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <button type="button" className="btn-ghost">
            Bulletins PDF
          </button>
          {onLogout && (
            <button type="button" className="btn-ghost" onClick={onLogout}>
              Déconnexion
            </button>
          )}
        </header>

        {/* ===== Hero : titre + orbe ===== */}
        <section id="classes" className="hero">
          <div className="hero-text">
            <div className="kicker">
              <span>Espace enseignant</span>
              <i />
            </div>
            <h1>
              Des notes
              <br />
              claires, une
              <br />
              classe qui
              <br />
              réussit.
            </h1>
            <p className="lead">
              Saisissez les notes des classes que l'administration vous a
              confiées. Le score de chaque classe se lit en direct : élevé,
              moyen ou faible.
            </p>
            <div className="stats">
              <span className="stat">
                <b>{CLASSES.length}</b>
                <small>{CLASSES.length > 1 ? "classes" : "classe"}</small>
              </span>
              <span className="stat">
                <b>{students.status === "ready" ? total : "—"}</b>
                <small>étudiants du groupe</small>
              </span>
              <span className="stat">
                <b>
                  {filledCount}/{total}
                </b>
                <small>notes saisies ici</small>
              </span>
            </div>
          </div>

          <div
            className="orb"
            role="img"
            aria-label={
              n
                ? `Analyse de ${cls.nom} : moyenne ${fmt(avg)} sur 20, ${pctHigh} % élevé, ${pctMid} % moyen, ${pctLow} % faible.`
                : "Aucune note saisie."
            }
          >
            <div className="orb-glow" />
            <div className="orb-ring" style={{ background: ringBackground }}>
              <div className="orb-core">
                <span className="orb-kicker">{cls.nom}</span>
                <span className="orb-value">{n ? fmt(avg) : "—"}</span>
                <span className="orb-sub">moyenne sur 20</span>
              </div>
            </div>
            <span className="float-pill p-high">
              <i style={{ background: HIGH }} />
              Élevé · {pctHigh} %
            </span>
            <span className="float-pill p-mid">
              <i style={{ background: MID }} />
              Moyen · {pctMid} %
            </span>
            <span className="float-pill p-low">
              <i style={{ background: LOW }} />
              Faible · {pctLow} %
            </span>
          </div>
        </section>

        {/* ===== Zone de travail ===== */}
        <section className="work">
          {/* --- Saisie --- */}
          <article id="saisie" className="card glass saisie">
            <div className="card-head">
              <h2>
                {cls.nom} · {mat.nom}
              </h2>
              <span className="muted">
                {ready ? `${filledCount} sur ${total} notes saisies` : "…"}
              </span>
            </div>

            <div className="search">
              <Svg size={18} stroke="#4C5088" sw={2}>
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4.5 4.5" />
              </Svg>
              <input
                type="search"
                aria-label="Trouver un étudiant"
                placeholder="Trouver un étudiant par son numéro"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>

            {status === "loading" && (
              <p className="muted empty" role="status">
                Chargement des étudiants et des notes…
              </p>
            )}
            {status === "error" && (
              <div role="alert" className="alert">
                {loadError}{" "}
                <button type="button" className="btn-outline" onClick={reload}>
                  Réessayer
                </button>
              </div>
            )}
            {status === "no-groupe" && (
              <p className="muted empty">
                Saisissez le groupe de la classe « {cls.nom} » pour afficher ses
                étudiants.
              </p>
            )}
            {status === "no-students" && (
              <p className="muted empty">
                Aucun étudiant actif et approuvé dans le groupe « {groupe} » de
                la classe « {cls.nom} ».
              </p>
            )}

            <ul className="rows">
              {rows.map((r) => (
                <li key={r.id} className="row">
                  <span className="avatar">{r.init}</span>
                  <div className="who">
                    <span className="name">{r.nom}</span>
                    <span className="muted small">Groupe {groupe}</span>
                  </div>
                  <div className="grade">
                    <div className="grade-line">
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.25"
                        min="0"
                        max={bareme}
                        placeholder="—"
                        aria-label={`Note de ${r.nom}`}
                        value={r.raw}
                        onChange={(e) => setGrade(r.id, e.target.value)}
                        disabled={saving}
                        className={`grade-input ${r.bad ? "is-bad" : r.ok ? "is-ok" : ""}`}
                      />
                      <span className="muted small">/ {bareme}</span>
                    </div>
                    <span className="hint">
                      {r.bad ? `Entre 0 et ${bareme}` : ""}
                    </span>
                  </div>
                  <div className="level">
                    <div className="track">
                      <div
                        className="fill"
                        style={{
                          width: `${r.ok ? (r.num / 20) * 100 : 0}%`,
                          background: r.cat ? r.cat.color : "transparent",
                        }}
                      />
                    </div>
                    <span className="level-label">
                      <i
                        style={{
                          background: r.ok
                            ? r.cat.color
                            : r.bad
                              ? "#B5401F"
                              : "rgba(42,45,94,0.25)",
                        }}
                      />
                      {r.ok ? r.cat.label : r.bad ? "Refusée" : "À saisir"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            {ready && total > 0 && rows.length === 0 && (
              <p className="muted empty">
                Aucun étudiant ne correspond à cette recherche.
              </p>
            )}

            {invalidCount > 0 && (
              <div role="alert" className="alert">
                <code>400</code> · {invalidCount}{" "}
                {invalidCount > 1 ? "notes refusées." : "note refusée."} Une
                note doit être comprise entre 0 et {bareme}, le service la
                refuse.
              </div>
            )}
            {saveError && (
              <div role="alert" className="alert">
                {saveError}
              </div>
            )}
            {saved && (
              <div className="notice">
                Notes enregistrées pour {cls.nom} · {mat.nom} · {typeLabel}.
              </div>
            )}
          </article>

          {/* --- Analyse + récapitulatif --- */}
          <div id="analyse" className="side">
            <aside className="card glass">
              <div>
                <h2 className="eyebrow">Analyse du score</h2>
                <span className="side-title">
                  {cls.nom} · {typeLabel}
                </span>
              </div>

              <ul className="levels">
                {levels.map((l) => (
                  <li key={l.label}>
                    <div className="levels-head">
                      <span className="levels-name">
                        <i style={{ background: l.color }} />
                        {l.label}
                        <small>{l.range}</small>
                      </span>
                      <span className="levels-pct">
                        {l.pct}
                        <small> %</small>
                      </span>
                    </div>
                    <div className="track">
                      <div
                        className="fill"
                        style={{ width: `${l.pct}%`, background: l.color }}
                      />
                    </div>
                    <span className="muted small">{plural(l.count)}</span>
                  </li>
                ))}
              </ul>

              <div className="spark-wrap">
                <span className="muted small">Note de chaque étudiant</span>
                <div
                  className="spark"
                  role="img"
                  aria-label="Diagramme des notes de la classe, avec les seuils à 10 et à 15 sur 20"
                >
                  <div className="threshold" style={{ bottom: "50%" }} />
                  <div className="threshold" style={{ bottom: "75%" }} />
                  {allRows.map((r) => (
                    <div
                      key={r.id}
                      className="spark-bar"
                      style={{
                        height: `${r.ok ? (r.num / 20) * 100 : 0}%`,
                        background: r.cat ? r.cat.color : "transparent",
                      }}
                    />
                  ))}
                </div>
                <div className="spark-legend">
                  <span>seuils : 10 et 15</span>
                  <span>0 à 20</span>
                </div>
              </div>

              <p className="insight">{insight}</p>
            </aside>

            <aside className="card glass-strong recap">
              <div>
                <span className="recap-title">
                  {cls.nom} · {mat.nom}
                </span>
                <span className="muted small block">
                  {typeLabel} · coefficient {mat.coef}
                </span>
              </div>
              <div className="recap-stats">
                <div>
                  <small>Meilleure</small>
                  <b>
                    {best ? `${fmt(best.v)} · ${best.nom.split(" ")[0]}` : "—"}
                  </b>
                </div>
                <div>
                  <small>Plus basse</small>
                  <b>
                    {worst
                      ? `${fmt(worst.v)} · ${worst.nom.split(" ")[0]}`
                      : "—"}
                  </b>
                </div>
              </div>
              <button
                type="button"
                className="btn-primary"
                disabled={!canSave}
                onClick={onSave}
              >
                {saving ? "Enregistrement…" : "Enregistrer les notes"}
              </button>
              <div className="recap-foot">
                <button type="button" className="btn-outline">
                  Importer un CSV
                </button>
                <code>saisirNotesEnMasse</code>
              </div>
            </aside>
          </div>
        </section>

        <footer id="reglages" className="footer">
          <code>
            listerEvaluations · obtenirNotesParEvaluation · saisirNotesEnMasse
          </code>
          <span>Mini-projet SOA et services web, Sujet 2</span>
        </footer>
      </div>
    </div>
  );
}
