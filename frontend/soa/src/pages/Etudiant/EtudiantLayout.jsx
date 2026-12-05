// src/pages/Etudiant/EtudiantLayout.jsx
// Cadre commun des pages étudiant : sidebar + barre du haut (même design que le Dashboard).
import Icon from "../../composants/icons";
import Sidebar from "../../composants/Sidebar";
import "./Dashboard.css";
import "./EtudiantPages.css";

export default function EtudiantLayout({ active, displayName = "Étudiant", onLogout, children }) {
  const initials =
    displayName.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "ET";

  return (
    <div className="student-dashboard">
      <Sidebar active={active} onLogout={onLogout} />

      <main className="student-main">
        <header className="student-topbar">
          <label className="top-search">
            <Icon name="search" size={19} />
            <input type="search" placeholder="Rechercher..." aria-label="Rechercher" />
          </label>
          <div className="topbar-actions">
            <button className="notification-button" type="button" aria-label="Notifications">
              <Icon name="bell" size={22} />
              <span>2</span>
            </button>
            <button className="profile-menu" type="button">
              <span className="profile-avatar">{initials}</span>
              <strong>{displayName}</strong>
              <span className="profile-chevron">⌄</span>
            </button>
          </div>
        </header>

        {children}

        <footer className="student-footer">© {new Date().getFullYear()} EduTruck · Ton avenir commence ici.</footer>
      </main>
    </div>
  );
}