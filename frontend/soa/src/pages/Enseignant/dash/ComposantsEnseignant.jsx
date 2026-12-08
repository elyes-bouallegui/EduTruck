import { useId, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  useEnseignant,
  BASE,
  TYPE_LABEL,
  fmt,
  plural,
} from "./DonneesEnseignant.jsx";
import "./ComposantsEnseignant.css";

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
  const uid = useId().replace(/:/g, "");
  const selectId = `ens-grp-${uid}`;
  const helpId = `ens-grp-help-${uid}`;
  const status = etat?.status ?? "idle";
  const loading = status === "loading" || status === "idle";
  const error = status === "error";
  const empty = status === "ready" && groupes.length === 0;
  const ready = status === "ready" && groupes.length > 0;
  const disabled = loading || error || empty;

  let placeholder = "Choisir un groupe";
  let helperText = "";
  if (loading) {
    placeholder = "Chargement des groupes…";
    helperText = "Chargement des groupes…";
  } else if (error) {
    placeholder = "Groupes indisponibles";
    helperText = etat.error || "Impossible de charger les groupes.";
  } else if (empty) {
    placeholder = "Aucun groupe disponible";
    helperText = "Aucun étudiant actif et approuvé pour cette classe.";
  } else if (ready) {
    helperText = `${groupes.length} groupe(s) pour ce niveau.`;
  }

  return (
    <div className="field field-groupe">
      <label htmlFor={selectId}>Groupe</label>
      <select
        id={selectId}
        value={value ?? ""}
        disabled={disabled}
        aria-busy={loading}
        aria-describedby={helperText ? helpId : undefined}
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
      {helperText && (
        <small
          id={helpId}
          role={error ? "alert" : undefined}
          className={`field-msg${error ? " field-msg-error" : ""}`}
        >
          {helperText}
        </small>
      )}
    </div>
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
    exporterCsv,
    ready,
    locked,
    telechargerPdf,
    soumettreAdmin,
    submittedMsg,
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
          <button
            type="button"
            className="btn-outline"
            disabled={!canPdf}
            onClick={soumettreAdmin}
          >
            Envoyer à l&apos;administration
          </button>
          <button
            type="button"
            className="btn-outline"
            disabled={!canPdf}
            onClick={telechargerPdf}
          >
            Télécharger le PDF
          </button>
          {submittedMsg && (
            <p className="notice small" role="status">
              {submittedMsg}
            </p>
          )}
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
        <div className="recap-csv-btns">
          <button
            type="button"
            className="btn-outline"
            disabled={locked}
            onClick={() => fileRef.current?.click()}
          >
            Importer CSV
          </button>
          <button
            type="button"
            className="btn-outline"
            disabled={!ready}
            onClick={exporterCsv}
          >
            Exporter CSV
          </button>
        </div>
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
