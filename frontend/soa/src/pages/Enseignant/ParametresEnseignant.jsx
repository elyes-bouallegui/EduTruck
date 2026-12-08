import { useCallback, useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import ChangePasswordForm from "../../composants/FormulaireChangementMotDePasse";
import { consulterProfil, getNomAffiche } from "../../clientEsb";
import { listerMatieres } from "../../clientMatiere";
import { listerEvaluations } from "../../clientNotes";
import { BASE, useEnseignant } from "./dash/DonneesEnseignant.jsx";
import "./ParametresEnseignant.css";

export default function ParametresEnseignant() {
  const uid = useId().replace(/:/g, "");
  const { classes } = useEnseignant();

  const [profile, setProfile] = useState(null);
  const [diagRunning, setDiagRunning] = useState(true);
  const [diag, setDiag] = useState([]);

  const fetchDiag = useCallback(async () => {
    const probe = async (name, port, fn) => {
      const t0 = performance.now();
      try {
        const msg = await fn();
        return {
          name,
          port,
          ok: true,
          ms: Math.max(1, Math.round(performance.now() - t0)),
          msg,
        };
      } catch (err) {
        return {
          name,
          port,
          ok: false,
          ms: Math.max(1, Math.round(performance.now() - t0)),
          msg: err?.message || "Indisponible",
        };
      }
    };

    const list = await Promise.all([
      probe("Authentification", "3002", async () => {
        const p = await consulterProfil();
        if (p) setProfile(p);
        return `Connecté (${p?.nomUtilisateur || "ok"})`;
      }),
      probe("Matières", "3004", async () => {
        const r = await listerMatieres({ page: 1, limit: 1 });
        return `${r.totalItems} matière(s)`;
      }),
      probe("Notes", "3005", async () => {
        const r = await listerEvaluations({ page: 1, limit: 1 });
        return `${r.totalItems} évaluation(s)`;
      }),
    ]);
    setDiag(list);
    setDiagRunning(false);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      fetchDiag();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchDiag]);

  const totalSubjects = classes.reduce((s, c) => s + c.mats.length, 0);

  return (
    <section className="ens-set view-enter">
      <div className="ens-set-head">
        <div>
          <h1>Paramètres enseignant</h1>
          <p className="muted">
            Compte personnel, sécurité du mot de passe et affectations pédagogiques.
          </p>
        </div>
        <div className="ens-set-links">
          <Link to={BASE} className="btn-outline">
            ← Retour au tableau de bord
          </Link>
          <Link to={`${BASE}/notes`} className="btn-outline">
            Saisie des notes
          </Link>
        </div>
      </div>

      <div className="ens-set-grid">
        {/* Profil & affectations */}
        <article
          className="card glass ens-set-card"
          aria-labelledby={`prof-h-${uid}`}
        >
          <h2 id={`prof-h-${uid}`}>Mon compte &amp; affectations</h2>
          <dl className="ens-set-dl">
            <div>
              <dt>Nom affiché</dt>
              <dd>{getNomAffiche() || profile?.nomUtilisateur || "Enseignant"}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{profile?.email || "—"}</dd>
            </div>
            <div>
              <dt>Téléphone</dt>
              <dd>{profile?.telephone || "Non renseigné"}</dd>
            </div>
            <div>
              <dt>Classes / Matières</dt>
              <dd>
                {classes.length} classe{classes.length > 1 ? "s" : ""} ·{" "}
                {totalSubjects} matière{totalSubjects > 1 ? "s" : ""}
              </dd>
            </div>
          </dl>

          {classes.length > 0 && (
            <ul className="ens-set-classes">
              {classes.map((c) => (
                <li key={c.nom}>
                  <strong>{c.nom}</strong>
                  <span>{c.mats.map((m) => m.nom).join(", ")}</span>
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* Changement de mot de passe */}
        <article
          className="card glass-strong ens-set-card"
          aria-labelledby={`sec-h-${uid}`}
        >
          <h2 id={`sec-h-${uid}`} className="visually-hidden">
            Sécurité du compte
          </h2>
          <ChangePasswordForm heading="Changer mon mot de passe" />
        </article>

        {/* Connectivité services */}
        <article
          className="card glass ens-set-card ens-set-wide"
          aria-labelledby={`diag-h-${uid}`}
        >
          <div className="ens-set-diag-head">
            <div>
              <h2 id={`diag-h-${uid}`}>État des services</h2>
              <p className="muted small">
                Vérification en direct des services Authentification, Matières et Notes.
              </p>
            </div>
            <button
              type="button"
              className="btn-outline"
              disabled={diagRunning}
              onClick={() => {
                setDiagRunning(true);
                fetchDiag();
              }}
            >
              {diagRunning ? "Test…" : "Tester"}
            </button>
          </div>
          <div className="ens-set-diag-grid">
            {diag.map((d) => (
              <div key={d.port} className="ens-set-diag-item">
                <div>
                  <strong>{d.name}</strong>
                  <small className="muted block">
                    Port {d.port} · {d.msg}
                  </small>
                </div>
                <span className={`ens-set-pill ${d.ok ? "ok" : "ko"}`}>
                  {d.ok ? `${d.ms} ms` : "Hors ligne"}
                </span>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
