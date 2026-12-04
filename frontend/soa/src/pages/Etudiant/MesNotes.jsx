// src/pages/Etudiant/MesNotes.jsx : page « Mes notes » (route /etudiant/notes)
import { useEffect, useMemo, useState } from "react";
import Icon from "../../composants/icons";
import EtudiantLayout from "./EtudiantLayout";
import "./MesNotes.css";
<<<<<<< HEAD
import { getReleve, moyenneMatiere, moyenneGenerale, mention, mentionClass, fmt } from "./utils/etudiantData";
=======
import { getReleve, moyenneMatiere, moyenneGenerale, mention, mentionClass, fmt } from "./etudiantData";
>>>>>>> origin/main

const TRIS = {
  matiere: (a, b) => a.nom.localeCompare(b.nom, "fr"),
  moyenne: (a, b) => (b.moyenne ?? -1) - (a.moyenne ?? -1),
  coef: (a, b) => b.coef - a.coef,
};

export default function MesNotes({ displayName, onLogout }) {
  const [releve, setReleve] = useState(null);
  const [semId, setSemId] = useState("S1");
  const [q, setQ] = useState("");
  const [tri, setTri] = useState("matiere");

  useEffect(() => {
    let actif = true;
    getReleve().then((r) => actif && setReleve(r));
    return () => { actif = false; };
  }, []);

  const semestre = releve?.semestres.find((s) => s.id === semId);

  // toutes les matières du semestre avec leur moyenne calculée
  const toutes = useMemo(
    () => (semestre ? semestre.matieres.map((m) => ({ ...m, moyenne: moyenneMatiere(m) })) : []),
    [semestre]
  );

  const lignes = useMemo(
    () => toutes.filter((m) => m.nom.toLowerCase().includes(q.trim().toLowerCase())).sort(TRIS[tri]),
    [toutes, q, tri]
  );

  if (!releve) {
    return (
      <EtudiantLayout active="notes" displayName={displayName} onLogout={onLogout}>
        <p className="pg-loading">Chargement de tes notes…</p>
      </EtudiantLayout>
    );
  }

  const notees = toutes.filter((m) => m.moyenne !== null);
  const generale = moyenneGenerale(semestre.matieres);
  const meilleure = notees.length ? notees.reduce((a, b) => (b.moyenne > a.moyenne ? b : a)) : null;
  const faible = notees.length ? notees.reduce((a, b) => (b.moyenne < a.moyenne ? b : a)) : null;
  const validees = notees.filter((m) => m.moyenne >= 10).length;
  const provisoire = semestre.statut !== "disponible";

  return (
    <EtudiantLayout active="notes" displayName={displayName} onLogout={onLogout}>
      <div className="pg-head">
        <div className="pg-title">
          <h1>Mes notes</h1>
          <p>Détail de tes notes (DS, TP, examen) et de tes moyennes par matière.</p>
        </div>

        <div className="seg" role="group" aria-label="Semestre">
          {releve.semestres.map((s) => (
            <button
              key={s.id}
              type="button"
              className={s.id === semId ? "on" : ""}
              aria-pressed={s.id === semId}
              onClick={() => setSemId(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {provisoire && (
        <p className="pg-notice">
          <b>Notes provisoires</b> : certaines notes ne sont pas encore publiées ({semestre.periode}).
        </p>
      )}

      {/* RÉSUMÉ */}
      <section className="summary-grid" aria-label="Résumé du semestre">
        <article className="summary-card">
          <div className="summary-icon"><Icon name="chart" size={30} /></div>
          <div className="summary-content">
            <span>Moyenne générale</span>
            <strong>{fmt(generale)} <small>/ 20</small></strong>
            <small>{mention(generale)}{provisoire ? " (provisoire)" : ""}</small>
          </div>
        </article>

        <article className="summary-card">
          <div className="summary-icon"><Icon name="trophy" size={30} /></div>
          <div className="summary-content">
            <span>Meilleure matière</span>
            <strong className="nt-strong-sm">{meilleure ? meilleure.nom : "—"}</strong>
            <small>{meilleure ? `${fmt(meilleure.moyenne)} / 20` : "Pas encore de note"}</small>
          </div>
        </article>

        <article className="summary-card">
          <div className="summary-icon"><Icon name="file" size={30} /></div>
          <div className="summary-content">
            <span>À renforcer</span>
            <strong className="nt-strong-sm">{faible ? faible.nom : "—"}</strong>
            <small>{faible ? `${fmt(faible.moyenne)} / 20` : "Pas encore de note"}</small>
          </div>
        </article>

        <article className="summary-card">
          <div className="summary-icon"><Icon name="chart" size={30} /></div>
          <div className="summary-content">
            <span>Matières validées</span>
            <strong>{validees} <small>/ {toutes.length}</small></strong>
            <small>moyenne ≥ 10</small>
          </div>
        </article>
      </section>

      <section className="nt-grid">
        {/* TABLEAU DES NOTES */}
        <article className="panel">
          <div className="panel-heading">
            <div className="heading-title">
              <span className="heading-icon"><Icon name="file" /></span>
              <h2>Notes par matière</h2>
            </div>

            <div className="nt-tools">
              <label className="nt-filter">
                <Icon name="search" size={15} />
                <input
                  type="search"
                  placeholder="Filtrer une matière…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  aria-label="Filtrer une matière"
                />
              </label>
              <select value={tri} onChange={(e) => setTri(e.target.value)} aria-label="Trier par">
                <option value="matiere">Trier : matière</option>
                <option value="moyenne">Trier : moyenne</option>
                <option value="coef">Trier : coefficient</option>
              </select>
            </div>
          </div>

          <div className="nt-table-wrap">
            <table className="nt-table">
              <thead>
                <tr>
                  <th>Matière</th>
                  <th>Coef.</th>
                  <th>DS</th>
                  <th>TP</th>
                  <th>Examen</th>
                  <th>Moyenne</th>
                  <th>Mention</th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((m) => (
                  <tr key={m.nom}>
                    <td>
                      <span className={`subject-icon ${m.icon}`}><Icon name={m.icon} size={16} /></span>
                      <div className="nt-subject">
                        <strong>{m.nom}</strong>
                        <small>{m.enseignant}</small>
                      </div>
                    </td>
                    <td>{m.coef}</td>
                    <td>{fmt(m.ds)}</td>
                    <td>{m.poids.tp ? fmt(m.tp) : <span className="nt-na">n/a</span>}</td>
                    <td>{fmt(m.examen)}</td>
                    <td>
                      <b className="nt-avg">{fmt(m.moyenne)}</b>
                      <div className="nt-bar" aria-hidden="true">
                        <i style={{ width: `${((m.moyenne ?? 0) / 20) * 100}%` }} />
                      </div>
                    </td>
                    <td>
                      <span className={`mention ${mentionClass(m.moyenne)}`}>{mention(m.moyenne)}</span>
                    </td>
                  </tr>
                ))}
                {lignes.length === 0 && (
                  <tr><td colSpan={7} className="nt-empty">Aucune matière trouvée.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </article>

        {/* GRAPHIQUE */}
        <article className="panel">
          <div className="panel-heading">
            <div className="heading-title">
              <span className="heading-icon"><Icon name="chart" /></span>
              <h2>Moyennes par matière</h2>
            </div>
          </div>

          <div className="nt-chart">
            {notees.map((m) => (
              <div className="nt-chart-row" key={m.nom}>
                <span>{m.nom}</span>
                <div className="nt-track">
                  <i className={mentionClass(m.moyenne)} style={{ width: `${(m.moyenne / 20) * 100}%` }} />
                </div>
                <b>{fmt(m.moyenne)}</b>
              </div>
            ))}
            {notees.length === 0 && <p className="nt-empty">Pas encore de moyenne.</p>}
            <div className="nt-scale"><span>0</span><span>10 (seuil)</span><span>20</span></div>
          </div>
        </article>
      </section>
    </EtudiantLayout>
  );
}