// src/profile/ProfileMenu.jsx
import { useEffect, useRef, useState } from "react";
<<<<<<< HEAD
import { Link } from "react-router-dom";
import "./Avatar.css";
import "./ProfileMenu.css";
import Avatar from "./Avatar";
import useProfile, { nomAffiche, formatTelephone } from "./utils/useProfile";
=======
import "./Profile.css";
import "./ProfileMenu.css";
import Avatar from "./Avatar";
import useProfile, { nomAffiche, formatTelephone } from "./useProfile";
>>>>>>> origin/main

export default function ProfileMenu({ profileHref = "/profil", onLogout }) {
  const { profile } = useProfile();
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const timer = useRef(null);

  const show = () => {
    clearTimeout(timer.current);
    setOpen(true);
  };

  // Petit délai avant fermeture pour éviter le clignotement
  const hide = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 150);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (!boxRef.current?.contains(e.target)) setOpen(false);
    };
    const esc = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const name = nomAffiche(profile);

  return (
    <div
      className="prf-menu"
      ref={boxRef}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={(e) => {
        if (!boxRef.current?.contains(e.relatedTarget)) hide();
      }}
    >
      <button
        type="button"
        className="prf-trigger"
        onClick={show}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span className="prf-trigger-name">{name}</span>
        <Avatar src={profile?.photoProfil} name={name} size={40} />
      </button>

      {open && (
        <div className="prf-pop" role="menu">
          <div className="prf-pop-head">
            <Avatar src={profile?.photoProfil} name={name} size={56} />
            <div className="prf-pop-info">
              <b>{name}</b>
              {profile?.email && <span>{profile.email}</span>}
              {profile?.telephone && (
                <span>{formatTelephone(profile.telephone)}</span>
              )}
            </div>
          </div>

<<<<<<< HEAD
          <Link
            className="prf-pop-link"
            to={profileHref}
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            Mon profil
          </Link>
=======
          <a className="prf-pop-link" href={profileHref} role="menuitem">
            Mon profil
          </a>
>>>>>>> origin/main

          <button
            type="button"
            className="prf-pop-link danger"
            onClick={onLogout}
            role="menuitem"
          >
            Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}