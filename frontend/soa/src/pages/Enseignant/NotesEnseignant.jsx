import { useEnseignant, TYPE_LABEL } from "./dash/EnseignantData.jsx";
import { AnalyseCard, RecapCard, StatutBanner, Svg } from "./dash/EnseignantParts.jsx";
import "./NotesEnseignant.css";

const fmt = (v) => (Math.round(v * 100) / 100).toString().replace(".", ",");

export default function NotesEnseignant() {
  const {
    cls, mat, types, allRows, setGrade, invalidCount, filledCount, payload, total,
    saved, q, setQ, importMsg, locked,
  } = useEnseignant();

  const query = q.trim().toLowerCase();
  const rows = allRows.filter((r) => !query || r.nom.toLowerCase().includes(query));

  return (
    <section className="work view-enter">
      {/* --- Saisie : une ligne par étudiant, une colonne par type de note --- */}
      <article className="card glass saisie">
        <div className="card-head">
          <h2>{cls.nom} · {mat.nom}</h2>
          <span className="muted">{filledCount} sur {total} notes saisies</span>
        </div>
        <p className="muted small types-note">
          Notes de cette matière : {types.map((t) => TYPE_LABEL[t]).join(" · ")}
          {!types.includes("TD") && " (pas de TD)"}
          {!types.includes("TP") && " (pas de TP)"}
          <br />Import CSV : colonnes etudiant, {types.join(", ")}.
        </p>

        {/* État de l'envoi à l'administration : en attente, validé ou refusé */}
        <StatutBanner />

        <div className="search">
          <Svg size={18} stroke="#4C5088" sw={2}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></Svg>
          <input type="search" aria-label="Trouver un étudiant" placeholder="Trouver un étudiant par son nom"
            value={q} onChange={(e) => setQ(e.target.value)} />
        </div>

        <div className="table-wrap">
          <div className="g-head" style={{ "--cols": types.length }} aria-hidden="true">
            <span>Étudiant</span>
            {types.map((t) => (<span key={t}>{TYPE_LABEL[t]}</span>))}
            <span>Moyenne</span>
          </div>
          <ul className="rows">
            {rows.map((r) => (
              <li key={r.nom} className="g-row" style={{ "--cols": types.length }}>
                <div className="g-who">
                  <span className="avatar">{r.init}</span>
                  <div className="who">
                    <span className="name">{r.nom}</span>
                    <span className="muted small">N° {String(r.i + 1).padStart(2, "0")}</span>
                  </div>
                </div>
                {r.cells.map((c) => (
                  <div key={c.t} className="g-cell">
                    <input type="number" inputMode="decimal" step="0.25" min="0" max="20" placeholder="—"
                      aria-label={`${c.t} de ${r.nom}`} value={c.raw} disabled={locked}
                      onChange={(e) => setGrade(r.i, c.t, e.target.value)}
                      className={`grade-input ${c.bad ? "is-bad" : c.ok ? "is-ok" : ""}`} />
                    <span className="hint">{c.bad ? "0 à 20" : ""}</span>
                  </div>
                ))}
                <div className="g-avg">
                  <span className="level-label">
                    <i style={{ background: r.moyCat ? r.moyCat.color : "rgba(42,45,94,0.25)" }} />
                    {r.moy !== null ? `${fmt(r.moy)} · ${r.moyCat.label}` : "À saisir"}
                  </span>
                  <div className="track">
                    <div className="fill" style={{ width: `${r.moy !== null ? (r.moy / 20) * 100 : 0}%`, background: r.moyCat ? r.moyCat.color : "transparent" }} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
        {rows.length === 0 && (<p className="muted empty">Aucun étudiant ne correspond à cette recherche.</p>)}

        {invalidCount > 0 && (
          <div role="alert" className="alert">
            <code>400</code> · {invalidCount} {invalidCount > 1 ? "notes refusées." : "note refusée."} Une note doit
            être comprise entre 0 et 20, le service la refuse.
          </div>
        )}
        {saved && (<div className="notice">{payload.length} notes enregistrées pour {cls.nom} · {mat.nom}.</div>)}
        {importMsg && (<div role={importMsg.kind === "alert" ? "alert" : undefined} className={importMsg.kind}>{importMsg.text}</div>)}
      </article>

      {/* --- Analyse + récapitulatif --- */}
      <div className="side">
        <AnalyseCard />
        <RecapCard saisie />
      </div>
    </section>
  );
}