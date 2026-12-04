// src/pages/Etudiant/Bulletins.jsx : page « Mes bulletins » (route /etudiant/bulletins)
<<<<<<< HEAD
// Seules les matières VALIDÉES par l'administration sont publiées, et uniquement les notes de l'étudiant connecté.
=======
>>>>>>> origin/main
import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "../../composants/icons";
import EtudiantLayout from "./EtudiantLayout";
import "./Bulletins.css";
import {
<<<<<<< HEAD
  getReleve, moyenneMatiere, mention, mentionClass,
  fmt, decision, appreciation,
} from "./utils/etudiantData";
import { useSoumissions, bulletinsDe, normTexte } from "../Enseignant/utils/soumissions";
=======
  getReleve, moyenneMatiere, moyenneGenerale, mention, mentionClass,
  fmt, decision, appreciation,
} from "./etudiantData";
>>>>>>> origin/main

const PRINT_MS = 3200;   // durée de l'impression
const PRINT_STEPS = 120; // le papier avance « par à-coups », comme une vraie imprimante
const FEED_STEP = 40;    // px ajoutés à chaque clic sur « Avancer »
const FEED_MAX = 160;

<<<<<<< HEAD
/* ---------- Publication : on n'affiche que ce que l'administration a validé ---------- */

// Associe chaque matière du relevé à la soumission validée (même nom de matière).
// Matière non validée : notes masquées (null) et aucune moyenne.
function appliquerValidations(matieres, pubMap) {
  return matieres.map((m) => {
    const p = pubMap.get(normTexte(m.nom));
    if (!p) return { ...m, valide: false, ds: null, tp: null, examen: null };
    return {
      ...m,
      valide: true,
      ds: p.notes.DS ?? null,
      tp: p.notes.TP ?? null,
      examen: p.notes.Examen ?? null,
    };
  });
}

const calcLignes = (matieres) =>
  matieres.map((m) => ({ ...m, moyenne: m.valide ? moyenneMatiere(m) : null }));

const moyGenerale = (lignes) => {
  const ok = lignes.filter((l) => l.moyenne !== null && !Number.isNaN(l.moyenne));
  const coefs = ok.reduce((a, l) => a + l.coef, 0);
  return coefs ? ok.reduce((a, l) => a + l.moyenne * l.coef, 0) / coefs : null;
};

export default function Bulletins({ displayName = "Étudiant", onLogout }) {
  const [releve, setReleve] = useState(null);
  const [selId, setSelId] = useState("S1");
  const soumissions = useSoumissions();
=======
export default function Bulletins({ displayName = "Étudiant", onLogout }) {
  const [releve, setReleve] = useState(null);
  const [selId, setSelId] = useState("S1");
>>>>>>> origin/main

  /* ---------- Animation d'impression ---------- */
  const [progress, setProgress] = useState(0);   // 0 = papier rentré, 1 = sorti
  const [feed, setFeed] = useState(0);           // avance supplémentaire (px)
  const [phase, setPhase] = useState("idle");    // idle | printing | done | torn | retracting
  const raf = useRef(0);
  const progressRef = useRef(0);

  const animate = useCallback((from, to, ms, steps, onDone) => {
    cancelAnimationFrame(raf.current);
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      let v = from + (to - from) * k;
      if (steps) v = Math.round(v * steps) / steps;
      progressRef.current = v;
      setProgress(v);
      if (k < 1) raf.current = requestAnimationFrame(tick);
      else onDone?.();
    };
    raf.current = requestAnimationFrame(tick);
  }, []);

  const reduced = () =>
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const imprimerAnim = useCallback(() => {
    setFeed(0);
    progressRef.current = 0;
    setProgress(0);
    if (reduced()) {
      progressRef.current = 1;
      setProgress(1);
      setPhase("done");
      return;
    }
    setPhase("printing");
    animate(0, 1, PRINT_MS, PRINT_STEPS, () => setPhase("done"));
  }, [animate]);

  const detacher = () => phase === "done" && setPhase("torn");
  const avancer = () => phase === "done" && setFeed((f) => Math.min(f + FEED_STEP, FEED_MAX));
  const reinitialiser = () => {
    setPhase("retracting");
    animate(progressRef.current, 0, 500, 0, () => {
      setFeed(0);
      setPhase("idle");
    });
  };

  useEffect(() => {
    let actif = true;
    getReleve().then((r) => actif && setReleve(r));
    return () => { actif = false; };
  }, []);

  // Le papier s'imprime à l'ouverture de la page et à chaque changement de semestre
  const pret = !!releve;
  useEffect(() => {
    if (pret) imprimerAnim();
    return () => cancelAnimationFrame(raf.current);
  }, [pret, selId, imprimerAnim]);

  if (!releve) {
    return (
      <EtudiantLayout active="bulletins" displayName={displayName} onLogout={onLogout}>
        <p className="pg-loading">Chargement de tes bulletins…</p>
      </EtudiantLayout>
    );
  }

<<<<<<< HEAD
  /* ---------- Matières validées par l'administration, pour CET étudiant ---------- */
  // bulletinsDe ne renvoie que les relevés « validé » et uniquement la ligne de l'étudiant connecté.
  const pubMap = new Map(
    bulletinsDe(soumissions, displayName).map((b) => [normTexte(b.matiere), b]),
  );

  const { etudiant, semestres } = releve;
  const sem = semestres.find((s) => s.id === selId);

  const lignes = calcLignes(appliquerValidations(sem.matieres, pubMap));
  const nbValidees = lignes.filter((l) => l.valide).length;
  const nbAttente = lignes.length - nbValidees;
  const publie = lignes.length > 0 && nbAttente === 0; // toutes les matières validées
  const provisoire = !publie;

  const generale = moyGenerale(lignes);
  const coefsNotes = lignes.filter((l) => l.moyenne !== null).reduce((a, l) => a + l.coef, 0);
  const coefsTotal = lignes.reduce((a, l) => a + l.coef, 0);
  const statutPourDecision = publie ? "disponible" : "en cours";
  const verdict = decision(generale, statutPourDecision);
=======
  const { etudiant, semestres } = releve;
  const sem = semestres.find((s) => s.id === selId);
  const provisoire = sem.statut !== "disponible";

  const lignes = sem.matieres.map((m) => ({ ...m, moyenne: moyenneMatiere(m) }));
  const generale = moyenneGenerale(sem.matieres);
  const coefsNotes = lignes.filter((l) => l.moyenne !== null).reduce((a, l) => a + l.coef, 0);
  const coefsTotal = lignes.reduce((a, l) => a + l.coef, 0);
  const verdict = decision(generale, sem.statut);
>>>>>>> origin/main

  // Impression : le navigateur permet « Enregistrer au format PDF »
  const imprimerPapier = () => window.print();

  const imprimante = phase === "printing";
  const pct = Math.round(progress * 100);

  return (
    <EtudiantLayout active="bulletins" displayName={displayName} onLogout={onLogout}>
      <div className="pg-head">
        <div className="pg-title">
          <h1>Mes bulletins</h1>
          <p>Consulte, imprime ou enregistre en PDF tes bulletins de notes.</p>
        </div>
      </div>

      <div className="bl-layout">
        {/* LISTE DES BULLETINS */}
        <aside className="bl-list" aria-label="Liste des bulletins">
          {semestres.map((s) => {
<<<<<<< HEAD
            const ls = calcLignes(appliquerValidations(s.matieres, pubMap));
            const dispo = ls.length > 0 && ls.every((l) => l.valide);
            const g = moyGenerale(ls);
=======
            const g = moyenneGenerale(s.matieres);
            const dispo = s.statut === "disponible";
>>>>>>> origin/main
            return (
              <button
                key={s.id}
                type="button"
                className={"bl-card" + (s.id === selId ? " on" : "")}
                aria-pressed={s.id === selId}
                onClick={() => setSelId(s.id)}
              >
                <span className="bl-card-ico"><Icon name="file" size={22} /></span>
                <span className="bl-card-body">
                  <b>{s.label}</b>
                  <small>{etudiant.annee} · {s.periode}</small>
                  <span className="bl-card-foot">
                    <span className={"bl-status " + (dispo ? "ok" : "wait")}>{dispo ? "Disponible" : "En cours"}</span>
                    <em>{dispo ? `${fmt(g)} / 20` : "Provisoire"}</em>
                  </span>
                </span>
              </button>
            );
          })}
        </aside>

        {/* BULLETIN « IMPRIMÉ » */}
        <section className="bl-main">
<<<<<<< HEAD
          {nbAttente > 0 && (
            <p className="bl-pending" role="status">
              {nbValidees === 0
                ? "Aucune matière n'est encore validée par l'administration : tes notes apparaîtront ici dès leur publication."
                : `${nbAttente} matière${nbAttente > 1 ? "s" : ""} en attente de validation par l'administration.`}
            </p>
          )}

=======
>>>>>>> origin/main
          <div className="bl-toolbar" role="toolbar" aria-label="Actions du bulletin">
            {imprimante ? (
              <span className="bl-tb printing" aria-live="polite">Impression {pct} %</span>
            ) : (
              <button type="button" className="bl-tb dark" onClick={imprimerAnim}>
                {phase === "idle" ? "Imprimer" : "Réimprimer"}
              </button>
            )}
            <button type="button" className="bl-tb accent" onClick={detacher} disabled={phase !== "done"}>
              Détacher
            </button>
            <button type="button" className="bl-tb" onClick={avancer} disabled={phase !== "done" || feed >= FEED_MAX}>
              Avancer
            </button>
            <button type="button" className="bl-tb" onClick={reinitialiser}
                    disabled={phase === "idle" || phase === "retracting"}>
              Réinitialiser
            </button>
            <button type="button" className="bl-tb primary" onClick={imprimerPapier}
                    title="Dans la fenêtre d'impression, choisis « Enregistrer au format PDF »">
              Télécharger en PDF
            </button>
          </div>

          <div className="bl-printer">
            {/* Fente de l'imprimante */}
            <div className="bl-slot" aria-hidden="true" />

            <div
              className="bl-zone"
              data-phase={phase}
              style={{ "--p": progress, "--feed": `${feed}px` }}
            >
              <div className="bl-paper">
                <article className="bl-sheet" id="bulletin">
                  {provisoire && <div className="bl-watermark" aria-hidden="true">PROVISOIRE</div>}

                  <header className="bl-head">
                    <div className="bl-brand">Edu<span>Truck</span></div>
                    <div className="bl-head-title">
                      <h2>Bulletin de notes</h2>
                      <p>{sem.label} · Année universitaire {etudiant.annee}</p>
                    </div>
                  </header>

                  <dl className="bl-info">
                    <div><dt>Étudiant</dt><dd>{displayName}</dd></div>
                    <div><dt>N° étudiant</dt><dd>{etudiant.numero}</dd></div>
                    <div><dt>Filière</dt><dd>{etudiant.filiere}</dd></div>
                    <div><dt>Niveau</dt><dd>{etudiant.niveau}</dd></div>
                    <div><dt>Période</dt><dd>{sem.periode}</dd></div>
                    <div><dt>Édité le</dt><dd>{new Date().toLocaleDateString("fr-FR")}</dd></div>
                  </dl>

                  <table className="bl-table">
                    <thead>
                      <tr>
                        <th>Matière</th>
                        <th>Coef.</th>
                        <th>DS</th>
                        <th>TP</th>
                        <th>Examen</th>
                        <th>Moyenne</th>
                        <th>Moy. × coef.</th>
                        <th>Appréciation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lignes.map((m) => (
                        <tr key={m.nom}>
<<<<<<< HEAD
                          <td className="left">
                            <strong>{m.nom}</strong>
                            {!m.valide && <small className="bl-wait"> · en attente de validation</small>}
                          </td>
=======
                          <td className="left"><strong>{m.nom}</strong></td>
>>>>>>> origin/main
                          <td>{m.coef}</td>
                          <td>{fmt(m.ds)}</td>
                          <td>{m.poids.tp ? fmt(m.tp) : "n/a"}</td>
                          <td>{fmt(m.examen)}</td>
                          <td><b>{fmt(m.moyenne)}</b></td>
                          <td>{m.moyenne === null ? "—" : fmt(m.moyenne * m.coef)}</td>
                          <td><span className={`mention ${mentionClass(m.moyenne)}`}>{mention(m.moyenne)}</span></td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td className="left" colSpan={1}>Total</td>
                        <td>{coefsNotes}{coefsNotes !== coefsTotal ? ` / ${coefsTotal}` : ""}</td>
                        <td colSpan={3} />
                        <td colSpan={3}>
                          Moyenne générale : <b>{fmt(generale)} / 20</b>
                        </td>
                      </tr>
                    </tfoot>
                  </table>

                  <div className="bl-result">
                    <div><span>Moyenne générale</span><strong>{fmt(generale)}<small> / 20</small></strong></div>
                    <div><span>Mention</span><strong>{mention(generale)}</strong></div>
<<<<<<< HEAD
                    <div>
                      <span>Rang</span>
                      <strong>
                        {publie && sem.rang ? `${sem.rang}${sem.rang === 1 ? "er" : "e"}` : "—"}
                        <small> / {sem.effectif}</small>
                      </strong>
                    </div>
=======
                    <div><span>Rang</span><strong>{sem.rang ? `${sem.rang}${sem.rang === 1 ? "er" : "e"}` : "—"}<small> / {sem.effectif}</small></strong></div>
>>>>>>> origin/main
                    <div className={"bl-verdict " + (verdict === "Admis" ? "ok" : verdict === "En attente" ? "wait" : "ko")}>
                      <span>Décision</span><strong>{verdict}</strong>
                    </div>
                  </div>

                  <div className="bl-council">
                    <h3>Appréciation du conseil de classe</h3>
<<<<<<< HEAD
                    <p>{appreciation(generale, statutPourDecision)}</p>
=======
                    <p>{appreciation(generale, sem.statut)}</p>
>>>>>>> origin/main
                  </div>

                  <footer className="bl-sign">
                    <div><span>Le directeur des études</span><i /></div>
                    <div><span>Cachet de l'établissement</span><i /></div>
                  </footer>
                </article>
              </div>
            </div>
          </div>
        </section>
      </div>
    </EtudiantLayout>
  );
}