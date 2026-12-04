// src/profile/Avatar.jsx
<<<<<<< HEAD
import "./Avatar.css";
=======
import "./Profile.css";
>>>>>>> origin/main

const COLORS = ["#ffab4a", "#f0c4a0", "#c9cff2", "#9fb4d6", "#ff9fc0", "#a8d8c4"];

const initials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("") || "?";

const colorOf = (name = "") => COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];

/** Photo de profil ronde, ou initiales colorées si pas de photo. */
export default function Avatar({ src, name, size = 44 }) {
  return (
    <span
      className="prf-avatar"
      style={{ width: size, height: size, fontSize: size * 0.38, background: src ? undefined : colorOf(name) }}
      aria-label={name}
    >
      {src ? <img src={src} alt={name} /> : initials(name)}
    </span>
  );
}