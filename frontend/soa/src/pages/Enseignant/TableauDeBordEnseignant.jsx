import { useNavigate } from "react-router-dom";
import { useEnseignant, BASE, fmt } from "./dash/DonneesEnseignant.jsx";
import { AnalyseCard, RecapCard, Svg } from "./dash/ComposantsEnseignant.jsx";
import "./TableauDeBordEnseignant.css";

export default function DashboardEnseignant() {
  const navigate = useNavigate();
  const {
    classes,
    cls,
    n,
    avg,
    pctHigh,
    pctMid,
    pctLow,
    ringBackground,
    subLabel,
    filledCount,
    total,
    totalEtudiants,
  } = useEnseignant();

  return (
    <>
      {/* ===== Hero : titre + orbe ===== */}
      <section className="hero view-enter">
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
            Saisissez les notes des classes que l'administration vous a confiées
            : TP, TD, DS et examen. Le score de chaque classe se lit en direct :
            élevé, moyen ou faible.
          </p>
          <div className="stats">
            <span className="stat">
              <b>{classes.length}</b>
              <small>classes</small>
            </span>
            <span className="stat">
              <b>{totalEtudiants}</b>
              <small>étudiants</small>
            </span>
            <span className="stat">
              <b>
                {filledCount}/{total}
              </b>
              <small>notes saisies ici</small>
            </span>
          </div>
          <button
            type="button"
            className="btn-primary hero-cta"
            onClick={() => navigate(`${BASE}/notes`)}
          >
            <Svg size={18} stroke="#fff" sw={2}>
              <path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z" />
              <path d="M14 7l3 3" />
            </Svg>
            Saisir les notes
          </button>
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
              <span className="orb-sub">{subLabel}</span>
            </div>
          </div>
          <span className="float-pill p-high">
            <i style={{ background: "#4B3F8F" }} />
            Élevé · {pctHigh} %
          </span>
          <span className="float-pill p-mid">
            <i style={{ background: "#8DB9F0" }} />
            Moyen · {pctMid} %
          </span>
          <span className="float-pill p-low">
            <i style={{ background: "#F08F6B" }} />
            Faible · {pctLow} %
          </span>
        </div>
      </section>

      {/* ===== Analyse + récapitulatif ===== */}
      <section className="work view-enter">
        <div id="analyse" className="side wide">
          <AnalyseCard />
          <RecapCard saisie={false} />
        </div>
      </section>
    </>
  );
}
