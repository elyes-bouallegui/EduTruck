// src/pages/Etudiant/EtudiantLayout.jsx
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "../../composants/icones";
import Sidebar from "../../composants/BarreLaterale";
import ClocheEtudiant from "./notif/ClocheEtudiant";
import ProfileMenu from "./MenuProfil";
import "./TableauDeBord.css";
import "./PagesEtudiant.css";

const QUICK_ROUTES = [
  { label: "Tableau de bord", keywords: "accueil dashboard moyenne", to: "/etudiant/dashboard" },
  { label: "Mes informations universitaires", keywords: "dossier filiere groupe cin inscription", to: "/etudiant/informations" },
  { label: "Mes notes", keywords: "notes ds tp examen matieres", to: "/etudiant/notes" },
  { label: "Mes bulletins", keywords: "bulletins pdf releve", to: "/etudiant/bulletins" },
  { label: "Messagerie", keywords: "messages enseignants discuter", to: "/etudiant/messages" },
  { label: "Mon profil", keywords: "profil compte photo email telephone", to: "/profil" },
  { label: "Paramètres", keywords: "theme sombre mot de passe securite", to: "/etudiant/parametres" },
];

export default function EtudiantLayout({
  active,
  displayName = "Étudiant",
  onLogout,
  searchValue,
  onSearchChange,
  children,
}) {
  const navigate = useNavigate();
  const [localQ, setLocalQ] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  const q = searchValue !== undefined ? searchValue : localQ;
  const setQ = onSearchChange || setLocalQ;

  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s || onSearchChange) return [];
    return QUICK_ROUTES.filter(
      (r) =>
        r.label.toLowerCase().includes(s) ||
        r.keywords.toLowerCase().includes(s),
    ).slice(0, 5);
  }, [q, onSearchChange]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (matches.length > 0) {
      setQ("");
      setSearchFocused(false);
      navigate(matches[0].to);
    }
  };

  return (
    <div className="student-dashboard">
      <Sidebar active={active} onLogout={onLogout} />

      <main className="student-main">
        <header className="student-topbar">
          <div className="top-search-box">
            <form className="top-search" role="search" onSubmit={handleSubmit}>
              <Icon name="search" size={19} />
              <input
                type="search"
                placeholder={
                  onSearchChange
                    ? "Rechercher..."
                    : "Aller à : notes, bulletins, paramètres..."
                }
                aria-label="Rechercher dans l'espace étudiant"
                value={q}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
                onChange={(e) => setQ(e.target.value)}
              />
            </form>
            {searchFocused && matches.length > 0 && (
              <ul className="top-search-results" role="listbox" aria-label="Raccourcis">
                {matches.map((m) => (
                  <li key={m.to}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setQ("");
                        setSearchFocused(false);
                        navigate(m.to);
                      }}
                    >
                      {m.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="topbar-actions">
            <ClocheEtudiant displayName={displayName} />
            <ProfileMenu
              profileHref="/profil"
              extraLinks={[{ to: "/etudiant/parametres", label: "Paramètres" }]}
              onLogout={onLogout}
            />
          </div>
        </header>

        {children}

        <footer className="student-footer">
          © {new Date().getFullYear()} EduTruck · Ton avenir commence ici.
        </footer>
      </main>
    </div>
  );
}
