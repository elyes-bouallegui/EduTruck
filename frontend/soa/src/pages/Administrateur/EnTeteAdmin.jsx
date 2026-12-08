import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import NotificationBell from "../../composants/ClocheNotification";
import ProfileMenu from "../Etudiant/MenuProfil";
import { useAdminNotifications } from "./notificationsAdmin";
import { useAdminPrefs } from "./stockagePrefsAdmin";
import { useSoumissions, STATUT } from "../Enseignant/utils/soumissions";
import { useDemandes, STATUT as STATUT_DEMANDE } from "../Etudiant/utils/demandesUniversite";
import "./EnTeteAdmin.css";

const ADMIN_NAV = [
  { key: "dashboard", to: "/admin/dashboard", label: "Tableau de bord" },
  { key: "matieres", to: "/admin/matieres", label: "Matières" },
  { key: "etudiants", to: "/admin/demandes", label: "Étudiants" },
  { key: "enseignants", to: "/admin/enseignants", label: "Enseignants" },
  { key: "notes", to: "/admin/validations", label: "Notes" },
  { key: "parametres", to: "/admin/parametres", label: "Paramètres" },
];

const PAGE_TITLES = {
  "/admin/dashboard": "Tableau de bord | EduTruck",
  "/admin/enseignants": "Enseignants | EduTruck",
  "/admin/matieres": "Matières | EduTruck",
  "/admin/demandes": "Étudiants | EduTruck",
  "/admin/validations": "Validation des notes | EduTruck",
  "/admin/parametres": "Paramètres | EduTruck",
  "/admin/profil": "Mon profil | EduTruck",
};

const SUPPORTS_POPOVER =
  typeof HTMLElement !== "undefined" &&
  Object.hasOwn(HTMLElement.prototype, "popover");

const isPopoverOpen = (el) => {
  if (!el) return false;
  try {
    return el.matches(":popover-open");
  } catch {
    return false;
  }
};

function MenuIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </svg>
  );
}

export default function AdminHeader({ onLogout }) {
  const uid = useId().replace(/:/g, "");
  const menuId = `admin-nav-${uid}`;
  const { pathname } = useLocation();
  const { notifications, markRead, markAllRead } = useAdminNotifications();
  const prefs = useAdminPrefs();
  const soumissions = useSoumissions();
  const demandes = useDemandes();
  const pendingValidations = soumissions.filter(
    (s) => s.statut === STATUT.ATTENTE,
  ).length;
  const pendingDemandes = demandes.filter(
    (d) => d.statut === STATUT_DEMANDE.ATTENTE,
  ).length;

  // Pastille « en attente » affichée à côté de certains liens
  const pendingPour = (to) => {
    if (to === "/admin/validations") return pendingValidations;
    if (to === "/admin/demandes") return pendingDemandes;
    return 0;
  };

  const headerRef = useRef(null);
  const innerRef = useRef(null);
  const menuRef = useRef(null);
  const isWideRef = useRef(false);
  const lastWidthRef = useRef(0);
  const rafRef = useRef(0);

  const [isWide, setIsWide] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const title = PAGE_TITLES[pathname];
    if (title) document.title = title;
  }, [pathname]);

  const measure = useCallback((force = false) => {
    const header = headerRef.current;
    const inner = innerRef.current;
    const menu = menuRef.current;
    if (!header || !inner || !menu) return;

    const currentWidth = header.getBoundingClientRect().width;
    if (!force && !isWideRef.current && currentWidth <= lastWidthRef.current) {
      return;
    }
    lastWidthRef.current = currentWidth;

    const wasOpen = SUPPORTS_POPOVER
      ? isPopoverOpen(menu)
      : !menu.hidden;

    header.classList.add("is-measuring");
    header.classList.add("is-wide");
    menu.removeAttribute("popover");
    menu.hidden = false;

    const wide = inner.scrollWidth <= inner.clientWidth;
    isWideRef.current = wide;

    if (wide) {
      setIsWide(true);
      setMenuOpen(false);
    } else {
      header.classList.remove("is-wide");
      if (SUPPORTS_POPOVER) {
        menu.setAttribute("popover", "auto");
        if (wasOpen && typeof menu.showPopover === "function") {
          menu.showPopover();
        }
      } else {
        menu.hidden = !wasOpen;
        setMenuOpen(wasOpen);
      }
      setIsWide(false);
    }

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      header.classList.remove("is-measuring");
    });
  }, []);

  useLayoutEffect(() => {
    measure(true);
  }, [measure, pendingValidations, pendingDemandes]);

  useEffect(() => {
    const header = headerRef.current;
    const menu = menuRef.current;
    if (!header || !menu) return undefined;

    const onToggle = (e) => {
      setMenuOpen(e.newState === "open");
    };
    menu.addEventListener("toggle", onToggle);

    let observer;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => measure(false));
      observer.observe(header);
      observer.observe(menu);
    }

    let cancelled = false;
    document.fonts?.ready?.then(() => {
      if (!cancelled) measure(true);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      menu.removeEventListener("toggle", onToggle);
      observer?.disconnect();
    };
  }, [measure]);

  const handleMenuButtonClick = () => {
    if (SUPPORTS_POPOVER) return;
    const menu = menuRef.current;
    if (!menu) return;
    const next = !menuOpen;
    menu.hidden = !next;
    setMenuOpen(next);
  };

  const handleNavClick = () => {
    if (isWide) return;
    const menu = menuRef.current;
    if (SUPPORTS_POPOVER && isPopoverOpen(menu)) {
      menu.hidePopover?.();
    } else if (!SUPPORTS_POPOVER && menu) {
      menu.hidden = true;
      setMenuOpen(false);
    }
  };

  return (
    <header
      ref={headerRef}
      className={`adm-hdr${isWide ? " is-wide" : ""}`}
    >
      <a href="#admin-main" className="adm-hdr-skip visually-hidden">
        Aller au contenu principal
      </a>

      <div ref={innerRef} className="adm-hdr-inner">
        <Link
          to={prefs.defaultLanding}
          className="adm-hdr-logo"
          aria-label="EduTruck Administration"
        >
          EduTruck<i>.</i>
        </Link>

        <nav className="adm-hdr-nav" aria-label="Administration">
          <button
            type="button"
            className="adm-hdr-menu-btn"
            {...(SUPPORTS_POPOVER
              ? { popoverTarget: menuId, popoverTargetAction: "toggle" }
              : {})}
            aria-controls={menuId}
            aria-expanded={menuOpen}
            onClick={handleMenuButtonClick}
          >
            <MenuIcon />
            <span>Menu</span>
          </button>

          <ul ref={menuRef} id={menuId} className="adm-hdr-menu">
            {ADMIN_NAV.map((item) => {
              const pending = item.to ? pendingPour(item.to) : 0;
              if (!item.to) {
                return (
                  <li key={item.key}>
                    <a
                      href="#!"
                      className="adm-hdr-link"
                      aria-disabled="true"
                      title="Page bientôt disponible"
                      onClick={(e) => {
                        e.preventDefault();
                        handleNavClick();
                      }}
                    >
                      <span>{item.label}</span>
                    </a>
                  </li>
                );
              }
              return (
                <li key={item.key}>
                  <NavLink
                    to={item.to}
                    className="adm-hdr-link"
                    onClick={handleNavClick}
                  >
                    <span>{item.label}</span>
                    {pending > 0 && (
                      <span
                        className="adm-hdr-count"
                        aria-label={`${pending} en attente`}
                      >
                        {pending}
                      </span>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="adm-hdr-right">
          <NotificationBell
            notifications={notifications}
            onMarkRead={markRead}
            onMarkAllRead={markAllRead}
          />

          <ProfileMenu profileHref="/admin/profil" onLogout={onLogout} />
        </div>
      </div>
    </header>
  );
}