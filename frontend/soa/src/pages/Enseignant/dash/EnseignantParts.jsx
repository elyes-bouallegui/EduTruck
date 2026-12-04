import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useEnseignant, BASE, fmt, plural } from "./EnseignantData.jsx";
import "./EnseignantParts.css";

/* ---------- Icône SVG ---------- */
export const Svg = ({ children, size = 20, fill = "none", stroke = "#2A2D5E", sw = 1.8 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={stroke}
    strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

/* ---------- Bandeau d'état de l'envoi à l'administration ---------- */
export function StatutBanner() {
  const { soumission } = useEnseignant();
  if (!soumission) return null;
  const d = new Date(soumission.envoyeLe).toLocaleString("fr-FR");

  if (soumission.statut === "en_attente")
    return (
      <div className="notice">
        Relevé envoyé à l'administration le {d}. En attente de validation : la saisie est verrouillée.
      </div>
    );
  if (soumission.statut === "valide")
    return (
      <div className="notice">
        Relevé validé par l'administration. Les bulletins sont publiés : chaque étudiant voit le sien.
      </div>
    );
  return (
    <div className="alert" role="alert">
      <b>Relevé refusé par l'administration.</b> Motif : {soumission.motif || "non précisé"}.
      Corrigez les notes, puis renvoyez le relevé.
    </div>
  );
}

/* ---------- Carte « Analyse du score » ---------- */
export function AnalyseCard() {
  const { cls, types, focusT, setFocus, levels, allRows, insight } = useEnseignant();

  return (
    <aside className="card glass">
      <div className="analyse-head">
        <div>
          <h2 className="eyebrow">Analyse du score</h2>
          <span className="side-title">{cls.nom} · {focusT}</span>
        </div>
        <label className="field narrow">
          Analyser
          <select value={focusT} onChange={(e) => setFocus(e.target.value)}>
            {["Moyenne", ...types].map((t) => (<option key={t} value={t}>{t}</option>))}
          </select>
        </label>
      </div>

      <ul className="levels">
        {levels.map((l) => (
          <li key={l.label}>
            <div className="levels-head">
              <span className="levels-name"><i style={{ background: l.color }} />{l.label}<small>{l.range}</small></span>
              <span className="levels-pct">{l.pct}<small> %</small></span>
            </div>
            <div className="track"><div className="fill" style={{ width: `${l.pct}%`, background: l.color }} /></div>
            <span className="muted small">{plural(l.count)}</span>
          </li>
        ))}
      </ul>

      <div className="spark-wrap">
        <span className="muted small">Note de chaque étudiant</span>
        <div className="spark" role="img" aria-label="Diagramme des notes de la classe, avec les seuils à 10 et à 15 sur 20">
          <div className="threshold" style={{ bottom: "50%" }} />
          <div className="threshold" style={{ bottom: "75%" }} />
          {allRows.map((r) => (
            <div key={r.nom} className="spark-bar"
              style={{ height: `${r.ok ? (r.score / 20) * 100 : 0}%`, background: r.cat ? r.cat.color : "transparent" }} />
          ))}
        </div>
        <div className="spark-legend"><span>seuils : 10 et 15</span><span>0 à 20</span></div>
      </div>

      <p className="insight">{insight}</p>
    </aside>
  );
}

/* ---------- Carte « Récapitulatif » ---------- */
// saisie = true  → boutons d'enregistrement et d'envoi à l'administration (page Notes)
// saisie = false → bouton « Saisir les notes » (page Dashboard)
export function RecapCard({ saisie = false }) {
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const {
    cls, mat, types, best, worst, canSave, setSaved, importCsv,
    locked, soumission, canSend, restantes, envoyerAdmin, telechargerPdf,
  } = useEnseignant();

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // permet de réimporter le même fichier
    if (!file) return;
    if (!saisie) navigate(`${BASE}/notes`); // on affiche le résultat sur la page de saisie
    await importCsv(file);
  };

  const labelEnvoi =
    soumission?.statut === "en_attente" ? "En attente de validation"
    : soumission?.statut === "valide" ? "Relevé validé"
    : soumission?.statut === "refuse" ? "Renvoyer à l'administration"
    : "Envoyer à l'administration (PDF)";

  return (
    <aside className="card glass-strong recap">
      <div>
        <span className="recap-title">{cls.nom} · {mat.nom}</span>
        <span className="muted small block">{types.join(" · ")} · coefficient {mat.coef}</span>
      </div>
      <div className="recap-stats">
        <div><small>Meilleure</small><b>{best ? `${fmt(best.v)} · ${best.nom.split(" ")[0]}` : "—"}</b></div>
        <div><small>Plus basse</small><b>{worst ? `${fmt(worst.v)} · ${worst.nom.split(" ")[0]}` : "—"}</b></div>
      </div>

      {saisie ? (
        <div className="recap-actions">
          <button type="button" className="btn-outline" disabled={!canSave || locked} onClick={() => setSaved(true)}>
            Enregistrer les notes
          </button>
          <button type="button" className="btn-primary" disabled={!canSend} onClick={envoyerAdmin}>
            {labelEnvoi}
          </button>
          {!locked && restantes > 0 && (
            <span className="muted small">
              Il reste {restantes} note{restantes > 1 ? "s" : ""} à saisir avant l'envoi.
            </span>
          )}
          <button type="button" className="btn-outline" disabled={!canSave} onClick={telechargerPdf}>
            Télécharger le PDF
          </button>
        </div>
      ) : (
        <button type="button" className="btn-primary" onClick={() => navigate(`${BASE}/notes`)}>
          Saisir les notes
        </button>
      )}

      <div className="recap-foot">
        <button type="button" className="btn-outline" disabled={locked} onClick={() => fileRef.current?.click()}>
          Importer un CSV
        </button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={onFile} />
        <code>POST /soumissions</code>
      </div>
    </aside>
  );
}