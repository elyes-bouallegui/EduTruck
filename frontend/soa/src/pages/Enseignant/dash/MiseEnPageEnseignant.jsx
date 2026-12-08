import { useEffect, useId } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { EnseignantProvider, useEnseignant, BASE } from "./DonneesEnseignant.jsx";
import { EtatDonnees, GroupeField, Svg } from "./ComposantsEnseignant.jsx";
import "./MiseEnPageEnseignant.css";

function Shell({ onLogout }) {
  const uid = useId().replace(/:/g, "");
  const filId = `ens-fil-${uid}`;
  const nivId = `ens-niv-${uid}`;
  const secId = `ens-sec-${uid}`;
  const matId = `ens-mat-${uid}`;

  const navigate = useNavigate();
  const { pathname } = useLocation();
  const {
    mi,
    cls,
    filiere,
    niveau,
    specialite,
    filieres,
    niveaux,
    sections,
    bootEtat,
    reload,
    chooseFiliere,
    chooseNiveau,
    chooseSection,
    chooseMat,
    chooseGroupe,
    groupesDisponibles,
    groupesEtat,
    nonLusMsgs,
    canPdf,
    telechargerPdf,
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
        <NavLink
          to={`${BASE}/parametres`}
          className={dockClass}
          aria-label="Paramètres"
          title="Paramètres et sécurité"
        >
          <Svg stroke="currentColor">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.2a1.6 1.6 0 0 0-1.5 1z" />
          </Svg>
        </NavLink>
      </nav>

      <div className="main">
        {/* ===== Barre de filtres : filière, niveau, section, matière, groupe ===== */}
        <header className="topbar">
          {cls && (
            <div className="filters-host">
              <div
                className="filters"
                role="group"
                aria-label="Filtres de classe et matière"
              >
                <div className="field">
                  <label htmlFor={filId}>Filière</label>
                  <select
                    id={filId}
                    value={filiere}
                    title={
                      filieres.find((f) => f.value === filiere)?.label || filiere
                    }
                    onChange={(e) => chooseFiliere(e.target.value)}
                  >
                    {filieres.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor={nivId}>Niveau</label>
                  <select
                    id={nivId}
                    value={niveau}
                    onChange={(e) => chooseNiveau(e.target.value)}
                  >
                    {niveaux.map((n) => (
                      <option key={n.value} value={n.value}>
                        {n.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor={secId}>Section</label>
                  <select
                    id={secId}
                    value={specialite}
                    title={specialite}
                    onChange={(e) => chooseSection(e.target.value)}
                  >
                    {sections.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor={matId}>Matière</label>
                  <select
                    id={matId}
                    value={mi}
                    onChange={(e) => chooseMat(+e.target.value)}
                  >
                    {cls.mats.map((m, j) => (
                      <option key={m.id} value={j}>
                        {m.nom}
                      </option>
                    ))}
                  </select>
                </div>

                <GroupeField
                  value={cls.groupe}
                  groupes={groupesDisponibles}
                  etat={groupesEtat}
                  onCommit={chooseGroupe}
                />
              </div>
            </div>
          )}

          <div className="topbar-actions">
            <span className="lock-pill">
              <Svg size={14} stroke="#4B3F8F" sw={2}>
                <rect x="5" y="11" width="14" height="9" rx="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
              </Svg>
              Affectées par l&apos;administration
            </span>
            <button
              type="button"
              className="btn-ghost"
              disabled={!canPdf}
              title={
                canPdf
                  ? "Télécharger le relevé PDF de la classe"
                  : "Sélectionnez un groupe et saisissez au moins une note"
              }
              onClick={telechargerPdf}
            >
              Bulletins PDF
            </button>
            {onLogout && (
              <button type="button" className="btn-ghost" onClick={onLogout}>
                Déconnexion
              </button>
            )}
          </div>
        </header>

        {bootEtat.kind === "ready" || pathname === `${BASE}/parametres` ? (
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
