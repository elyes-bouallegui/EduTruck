import { useState } from "react";
import "./Notes.css";

/* ---------- Données d'exemple (à remplacer par vos appels API) ---------- */
// Classes et matières affectées à l'enseignant par l'administration.
// Plus tard : GET /enseignants/{id}/affectations
const CLASSES = [
  {
    nom: "GL2-A",
    mats: [
      { nom: "Services Web et SOA", coef: 2 },
      { nom: "Bases de données", coef: 3 },
    ],
    students: [
      "Amine B.",
      "Asma C.",
      "Bilel D.",
      "Chaima E.",
      "Dhia F.",
      "Eya G.",
      "Farouk H.",
      "Ghada J.",
    ],
  },
  {
    nom: "GL2-B",
    mats: [{ nom: "Services Web et SOA", coef: 2 }],
    students: [
      "Hamza K.",
      "Ines L.",
      "Jawher M.",
      "Khaled N.",
      "Lina O.",
      "Mehdi P.",
      "Nour R.",
      "Omar S.",
    ],
  },
  {
    nom: "GL3-A",
    mats: [{ nom: "Bases de données", coef: 3 }],
    students: [
      "Rim T.",
      "Sami U.",
      "Takwa V.",
      "Wassim W.",
      "Yassine X.",
      "Yosr Y.",
      "Zied Z.",
      "Meriem Q.",
    ],
  },
];
const TYPES = ["DS", "Examen", "TP"];

/* ---------- Couleurs des trois niveaux ---------- */
const HIGH = "#4B3F8F"; // élevé  : 15 et plus
const MID = "#8DB9F0"; // moyen  : 10 à 14,9
const LOW = "#F08F6B"; // faible : moins de 10

/* ---------- Utilitaires ---------- */
const hash = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
};
// Notes de départ pour la démo (la dernière reste vide).
const defaults = (key, n) =>
  Array.from({ length: n }, (_, i) =>
    i === n - 1 ? "" : String(5 + ((hash(key) + i * 7) % 29) / 2),
  );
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

/* ---------- Application ---------- */
export default function Notes({ onLogout }) {
  const [ci, setCi] = useState(0);
  const [mi, setMi] = useState(0);
  const [type, setType] = useState("DS");
  const [grades, setGrades] = useState({});
  const [saved, setSaved] = useState(false);
  const [q, setQ] = useState("");

  const cls = CLASSES[ci];
  const mat = cls.mats[Math.min(mi, cls.mats.length - 1)];
  const key = `${ci}|${mi}|${type}`;
  const current = grades[key] ?? defaults(key, cls.students.length);

  const setGrade = (i, value) => {
    const next = [...current];
    next[i] = value;
    setGrades({ ...grades, [key]: next });
    setSaved(false);
  };

  /* Lignes + validation (règle de gestion : note entre 0 et 20, sinon refus 400) */
  let invalidCount = 0;
  const valid = [];
  const allRows = cls.students.map((nom, i) => {
    const raw = current[i];
    const filled = String(raw).trim() !== "";
    const num = parseFloat(String(raw).replace(",", "."));
    const bad = filled && (Number.isNaN(num) || num < 0 || num > 20);
    const ok = filled && !bad;
    if (bad) invalidCount++;
    if (ok) valid.push({ v: num, nom });
    const [a, b] = nom.split(" ");
    return {
      i,
      nom,
      raw,
      num,
      ok,
      bad,
      filled,
      cat: ok ? catOf(num) : null,
      init: (a[0] || "") + (b ? b[0] : ""),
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
  const total = cls.students.length;
  const canSave = invalidCount === 0 && filledCount > 0;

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
                value={ci}
                onChange={(e) => {
                  setCi(+e.target.value);
                  setMi(0);
                  setSaved(false);
                  setQ("");
                }}
              >
                {CLASSES.map((c, i) => (
                  <option key={c.nom} value={i}>
                    {c.nom} · {c.students.length} étudiants
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Matière
              <select
                value={mi}
                onChange={(e) => {
                  setMi(+e.target.value);
                  setSaved(false);
                }}
              >
                {cls.mats.map((m, j) => (
                  <option key={m.nom} value={j}>
                    {m.nom}
                  </option>
                ))}
              </select>
            </label>
            <label className="field narrow">
              Type de note
              <select
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  setSaved(false);
                }}
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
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
                <small>classes</small>
              </span>
              <span className="stat">
                <b>{CLASSES.reduce((s, c) => s + c.students.length, 0)}</b>
                <small>étudiants</small>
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
                {filledCount} sur {total} notes saisies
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
                placeholder="Trouver un étudiant par son nom"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>

            <ul className="rows">
              {rows.map((r) => (
                <li key={r.nom} className="row">
                  <span className="avatar">{r.init}</span>
                  <div className="who">
                    <span className="name">{r.nom}</span>
                    <span className="muted small">
                      N° {String(r.i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <div className="grade">
                    <div className="grade-line">
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.25"
                        placeholder="—"
                        aria-label={`Note de ${r.nom}`}
                        value={r.raw}
                        onChange={(e) => setGrade(r.i, e.target.value)}
                        className={`grade-input ${r.bad ? "is-bad" : r.ok ? "is-ok" : ""}`}
                      />
                      <span className="muted small">/ 20</span>
                    </div>
                    <span className="hint">{r.bad ? "Entre 0 et 20" : ""}</span>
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
            {rows.length === 0 && (
              <p className="muted empty">
                Aucun étudiant ne correspond à cette recherche.
              </p>
            )}

            {invalidCount > 0 && (
              <div role="alert" className="alert">
                <code>400</code> · {invalidCount}{" "}
                {invalidCount > 1 ? "notes refusées." : "note refusée."} Une
                note doit être comprise entre 0 et 20, le service la refuse.
              </div>
            )}
            {saved && (
              <div className="notice">
                Notes enregistrées pour {cls.nom} · {mat.nom} · {type}.
              </div>
            )}
          </article>

          {/* --- Analyse + récapitulatif --- */}
          <div id="analyse" className="side">
            <aside className="card glass">
              <div>
                <h2 className="eyebrow">Analyse du score</h2>
                <span className="side-title">
                  {cls.nom} · {type}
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
                      key={r.nom}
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
                  {type} · coefficient {mat.coef}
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
                onClick={() => setSaved(true)}
              >
                Enregistrer les notes
              </button>
              <div className="recap-foot">
                <button type="button" className="btn-outline">
                  Importer un CSV
                </button>
                <code>POST /notes</code>
              </div>
            </aside>
          </div>
        </section>

        <footer id="reglages" className="footer">
          <code>GET /etudiants/{"{id}"}/notes · POST /notes</code>
          <span>
            Maquette avec données d'exemple · Mini-projet SOA et services web,
            Sujet 2
          </span>
        </footer>
      </div>
    </div>
  );
}
