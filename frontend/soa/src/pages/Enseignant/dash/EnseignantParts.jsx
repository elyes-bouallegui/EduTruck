import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  useEnseignant,
  BASE,
  TYPE_LABEL,
  fmt,
  plural,
} from "./EnseignantData.jsx";
import "./EnseignantParts.css";

/* ---------- Icône SVG ---------- */
export const Svg = ({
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

/* ---------- Chargement / erreur / vide ---------- */
// etat = { kind: "loading" | "error" | "empty" | "ready", message }
export function EtatDonnees({ etat, onRetry }) {
  if (etat.kind === "ready") return null;
  if (etat.kind === "loading")
    return (
      <p className="muted empty" role="status">
        {etat.message}
      </p>
    );
  if (etat.kind === "empty")
    return <p className="muted empty">{etat.message}</p>;
  return (
    <div role="alert" className="alert">
      {etat.message}{" "}
      {onRetry && (
        <button type="button" className="btn-outline" onClick={onRetry}>
          Réessayer
        </button>
      )}
    </div>
  );
}

/* ---------- Groupe de la classe (choisi dans la liste fournie par etudiants-service) ---------- */
// value    : groupe sélectionné ("" si aucun)
// groupes  : [{ groupe, nombreEtudiants }] (groupesDisponibles du contexte)
// etat     : { status: "idle" | "loading" | "ready" | "error", error } (groupesEtat du contexte)
// onCommit : appelé avec le nom du groupe choisi ("" pour revenir à « Choisir un groupe »)
export function GroupeField({ value, groupes = [], etat, onCommit }) {
  const status = etat?.status ?? "idle";
  const loading = status === "loading" || status === "idle";
  const error = status === "error";
  const empty = status === "ready" && groupes.length === 0;
  const disabled = loading || error || empty;

  let placeholder = "Choisir un groupe";
  if (loading) placeholder = "Chargement des groupes…";
  else if (error) placeholder = "Groupes indisponibles";
  else if (empty) placeholder = "Aucun groupe disponible";

  return (
    <label className="field narrow">
      Groupe
      <select
        value={value ?? ""}
        disabled={disabled}
        aria-busy={loading}
        onChange={(e) => onCommit(e.target.value)}
      >
        <option value="">{placeholder}</option>
        {groupes.map((g) => {
          const nomGroupe = /^groupe\s+/i.test(g.groupe)
            ? g.groupe
            : `Groupe ${g.groupe}`;

          return (
            <option key={g.groupe} value={g.groupe}>
              {nomGroupe} ({plural(g.nombreEtudiants)})
            </option>
          );
        })}
      </select>
      {error && (
        <span role="alert" className="small">
          {etat.error || "Impossible de charger les groupes."}
        </span>
      )}
      {empty && (
        <span className="muted small">
          Aucun étudiant actif et approuvé pour cette classe.
        </span>
      )}
    </label>
  );
}

/* ---------- Carte « Analyse du score » ---------- */
export function AnalyseCard() {
  const { cls, types, focusT, focusLabel, setFocus, levels, allRows, insight } =
    useEnseignant();

  return (
    <aside className="card glass">
      <div className="analyse-head">
        <div>
          <h2 className="eyebrow">Analyse du score</h2>
          <span className="side-title">
            {cls.nom} · {focusLabel}
          </span>
        </div>
        <label className="field narrow">
          Analyser
          <select value={focusT} onChange={(e) => setFocus(e.target.value)}>
            <option value="Moyenne">Moyenne</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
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
                height: `${r.ok ? (r.score / 20) * 100 : 0}%`,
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
  );
}

/* ---------- Carte « Récapitulatif » ---------- */
// saisie = true  → boutons d'enregistrement (page Notes)
// saisie = false → bouton « Saisir les notes » (page Dashboard)
export function RecapCard({ saisie = false }) {
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const {
    cls,
    mat,
    types,
    best,
    worst,
    canSave,
    canPdf,
    saving,
    enregistrer,
    importCsv,
    locked,
    telechargerPdf,
  } = useEnseignant();

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // permet de réimporter le même fichier
    if (!file) return;
    if (!saisie) navigate(`${BASE}/notes`); // on affiche le résultat sur la page de saisie
    await importCsv(file);
  };

  return (
    <aside className="card glass-strong recap">
      <div>
        <span className="recap-title">
          {cls.nom} · {mat.nom}
        </span>
        <span className="muted small block">
          {types.map((t) => TYPE_LABEL[t]).join(" · ")} · coefficient {mat.coef}
        </span>
      </div>
      <div className="recap-stats">
        <div>
          <small>Meilleure</small>
          <b>{best ? `${fmt(best.v)} · ${best.nom.split(" ")[0]}` : "—"}</b>
        </div>
        <div>
          <small>Plus basse</small>
          <b>{worst ? `${fmt(worst.v)} · ${worst.nom.split(" ")[0]}` : "—"}</b>
        </div>
      </div>

      {saisie ? (
        <div className="recap-actions">
          <button
            type="button"
            className="btn-primary"
            disabled={!canSave}
            onClick={enregistrer}
          >
            {saving ? "Enregistrement…" : "Enregistrer les notes"}
          </button>
          {/* Aucune opération du service notes ne permet d'envoyer un relevé à l'administration. */}
          <button
            type="button"
            className="btn-outline"
            disabled
            title="Indisponible : aucune opération SOAP n'existe pour envoyer un relevé à l'administration."
          >
            Envoyer à l'administration (indisponible)
          </button>
          <button
            type="button"
            className="btn-outline"
            disabled={!canPdf}
            onClick={telechargerPdf}
          >
            Télécharger le PDF
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn-primary"
          onClick={() => navigate(`${BASE}/notes`)}
        >
          Saisir les notes
        </button>
      )}

      <div className="recap-foot">
        <button
          type="button"
          className="btn-outline"
          disabled={locked}
          onClick={() => fileRef.current?.click()}
        >
          Importer un CSV
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={onFile}
        />
        <code>saisirNotesEnMasse</code>
      </div>
    </aside>
  );
}
