import React from "react";
import Icon from "./icons";
import "./Sidebar.css";

/*
  Sidebar.jsx - menu latéral EduTruck
  Props :
    - active    : clé de la page courante (par défaut "dashboard")
    - onLogout  : fonction appelée au clic sur « Déconnexion »
    - items     : liste des liens (par défaut ceux de l'étudiant ; l'admin passe les siens)
*/

const ITEMS = [
  { key: "dashboard", label: "Tableau de bord", icon: "home", href: "/etudiant/dashboard" },
  { key: "informations", label: "Mes informations", icon: "user", href: "/etudiant/informations" },
  { key: "notes", label: "Mes notes", icon: "chart", href: "/etudiant/notes" },
  { key: "bulletins", label: "Mes bulletins", icon: "file", href: "/etudiant/bulletins" },
  { key: "profil", label: "Mon profil", icon: "user", href: "/profil" },
  { key: "messages", label: "Messagerie", icon: "mail", href: "/etudiant/messages" },
  { key: "parametres", label: "Paramètres", icon: "settings", href: "/etudiant/parametres" },
];

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 64 56" aria-hidden="true">
      <defs>
        <linearGradient id="capTop" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff3552" />
          <stop offset="1" stopColor="#c8102e" />
        </linearGradient>
      </defs>
      <path d="M15 25v11c0 6 8 10 17 10s17-4 17-10V25L32 32Z" fill="#a50d26" />
      <path d="M32 4 61 17 32 30 3 17Z" fill="url(#capTop)" />
      <path d="M58 19v19" stroke="#e5173a" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="58" cy="41" r="3" fill="#e5173a" />
    </svg>
  );
}

function TopSwoosh() {
  return (
    <svg className="sidebar-swoosh" viewBox="0 0 248 70" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="swooshGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e5173a" stopOpacity="0" />
          <stop offset=".12" stopColor="#e5173a" />
          <stop offset="1" stopColor="#7d0a1d" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 10C55 6 150 24 248 58 150 36 55 26 0 34Z" fill="url(#swooshGrad)" />
    </svg>
  );
}

function BottomWaves() {
  return (
    <svg className="sidebar-waves" viewBox="0 0 248 240" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="waveRed" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f01d42" />
          <stop offset="1" stopColor="#9c0c24" />
        </linearGradient>
      </defs>
      <path d="M0 118C60 96 112 150 172 172 206 184 232 178 248 162V240H0Z" fill="#6f091b" />
      <path d="M0 150C52 128 104 176 162 192 202 202 232 198 248 188V240H0Z" fill="url(#waveRed)" />
      <path d="M0 136C55 110 112 168 176 184 210 192 236 184 248 172" fill="none" stroke="#ff5a74" strokeOpacity=".65" strokeWidth="1.6" />
      <path d="M0 196C62 180 124 212 192 212 222 212 240 207 248 202V240H0Z" fill="#070708" fillOpacity=".6" />
    </svg>
  );
}

export default function Sidebar({ active = "dashboard", onLogout, items = ITEMS }) {
  return (
    <aside className="student-sidebar">
      <TopSwoosh />
      <BottomWaves />

      <a className="student-brand" href="/etudiant/dashboard" aria-label="EduTruck accueil">
        <BrandMark />
        <span className="brand-name">Edu<span>Truck</span></span>
        <small>Apprendre · Réussir · Grandir</small>
      </a>

      <nav className="student-nav" aria-label="Navigation">
        {items.map((item) => {
          const isActive = item.key === active;
          return (
            <a
              key={item.key}
              href={item.href}
              className={`student-nav-link${isActive ? " active" : ""}`}
              aria-current={isActive ? "page" : undefined}
              onClick={isActive ? (e) => e.preventDefault() : undefined}
            >
              <Icon name={item.icon} size={22} filled={isActive && item.icon === "home"} />
              <span>{item.label}</span>
            </a>
          );
        })}
      </nav>

      <button className="student-logout" type="button" onClick={onLogout}>
        <Icon name="logout" size={22} />
        <span>Déconnexion</span>
      </button>
    </aside>
  );
}