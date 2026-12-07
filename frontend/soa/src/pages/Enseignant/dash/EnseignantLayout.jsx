import { useEffect } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { EnseignantProvider, useEnseignant, BASE } from "./EnseignantData.jsx";
import { EtatDonnees, GroupeField, Svg } from "./EnseignantParts.jsx";
import "./EnseignantLayout.css";

function Shell({ onLogout }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const {
    ci,
    mi,
    cls,
    classes,
    bootEtat,
    reload,
    chooseClass,
    chooseMat,
    chooseGroupe,
    groupesDisponibles,
    groupesEtat,
    nonLusMsgs,
  } = useEnseignant();

  // Remonter en haut à chaque changement de page
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  const goAnalyse = () => {
    navigate(BASE);
    setTimeout(
      () =>
        document
          .getElementById("analyse")
          ?.scrollIntoView({ behavior: "smooth" }),
      120,
    );
  };
  const dockClass = ({ isActive }) => `dock-link ${isActive ? "active" : ""}`;

  return (
    <div className="page">
      {/* ===== Rail d'icônes ===== */}
      <nav className="dock glass" aria-label="Navigation">
        <NavLink
          to={BASE}
          end
          className={dockClass}
          aria-label="Dashboard"
          title="Dashboard"
        >
          <Svg fill="currentColor" stroke="currentColor" sw={1.5}>
            <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />
          </Svg>
        </NavLink>
        <NavLink
          to={`${BASE}/notes`}
          className={dockClass}
          aria-label="Saisie des notes"
          title="Saisie des notes"
        >
          <Svg stroke="currentColor">
            <path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z" />
            <path d="M14 7l3 3" />
          </Svg>
        </NavLink>
        <NavLink
          to={`${BASE}/messages`}
          className={dockClass}
          aria-label="Messagerie"
          title="Messagerie"
        >
          <Svg stroke="currentColor">
            <path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z" />
            <path d="M8 10h8M8 13h5" />
          </Svg>
          {nonLusMsgs > 0 && <span className="dock-badge">{nonLusMsgs}</span>}
        </NavLink>
        <button
          type="button"
          className="dock-link"
          aria-label="Analyse"
          title="Analyse"
          onClick={goAnalyse}
        >
          <Svg stroke="currentColor">
            <path d="M5 20V11M12 20V5M19 20v-7" />
          </Svg>
        </button>
      </nav>

      <div className="main">
        {/* ===== Barre de filtres : classe, matière ===== */}
        <header className="topbar">
          <span className="lock-pill glass-strong">
            <Svg size={16} stroke="#4B3F8F" sw={2}>
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </Svg>
            Affectées par l'administration
          </span>

          {cls && (
            <div className="filters glass-strong">
              <label className="field">
                Classe
                <select
                  value={ci}
                  onChange={(e) => chooseClass(+e.target.value)}
                >
                  {classes.map((c, i) => (
                    <option key={c.nom} value={i}>
                      {c.nom}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Matière
                <select value={mi} onChange={(e) => chooseMat(+e.target.value)}>
                  {cls.mats.map((m, j) => (
                    <option key={m.id} value={j}>
                      {m.nom}
                    </option>
                  ))}
                </select>
              </label>
              <GroupeField
                value={cls.groupe}
                groupes={groupesDisponibles}
                etat={groupesEtat}
                onCommit={chooseGroupe}
              />
            </div>
          )}

          <button type="button" className="btn-ghost">
            Bulletins PDF
          </button>
          {onLogout && (
            <button type="button" className="btn-ghost" onClick={onLogout}>
              Déconnexion
            </button>
          )}
        </header>

        {bootEtat.kind === "ready" ? (
          <Outlet />
        ) : (
          <section className="work">
            <article className="card glass saisie">
              <EtatDonnees etat={bootEtat} onRetry={reload} />
            </article>
          </section>
        )}
      </div>
    </div>
  );
}

export default function EnseignantLayout({ onLogout }) {
  return (
    <EnseignantProvider>
      <Shell onLogout={onLogout} />
    </EnseignantProvider>
  );
}
