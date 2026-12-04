// src/profile/ProfilePage.jsx
<<<<<<< HEAD
import { Link } from "react-router-dom";
import "./Avatar.css";
import Avatar from "./Avatar";
import useProfile, { nomAffiche, formatTelephone } from "./utils/useProfile";
=======
import "./Profile.css";
import Avatar from "./Avatar";
import useProfile, { nomAffiche, formatTelephone } from "./useProfile";
>>>>>>> origin/main

const Row = ({ label, value }) => (
  <div className="prf-row">
    <dt>{label}</dt>
    <dd>{value || <span className="prf-empty">Non renseigné</span>}</dd>
  </div>
);

/**
 * Page « Mon profil » : affiche ce que l'utilisateur a saisi à l'inscription.
<<<<<<< HEAD
 * Props : onLogout, backHref (lien « ← Retour », "/" par défaut), header
 */
export default function ProfilePage({ onLogout, backHref = "/", header = null }) {
=======
 * Props : onLogout, backHref (lien « ← Retour », "/" par défaut)
 */
export default function ProfilePage({ onLogout, backHref = "/" }) {
>>>>>>> origin/main
  const { profile, loading } = useProfile();
  const name = nomAffiche(profile);

  return (
<<<<<<< HEAD
    <div className={`prf-page${header ? " has-header" : ""}`}>
      {header}

      <main
        id={header ? "admin-main" : undefined}
        tabIndex={header ? -1 : undefined}
        className={header ? "prf-main" : undefined}
      >
        <div className="prf-card">
          <Link className="prf-back" to={backHref}>
            ← Retour
          </Link>

          <div className="prf-hero">
            <Avatar src={profile?.photoProfil} name={name} size={120} />
            <h1>{name}</h1>
            {profile?.email && <p className="prf-chip">{profile.email}</p>}
            {loading && <p className="prf-loading">Mise à jour…</p>}
          </div>

          {!profile ? (
            <p className="prf-empty center">
              Aucune information de profil. Reconnecte-toi.
            </p>
          ) : (
            <dl className="prf-list">
              <Row label="Nom d'utilisateur" value={profile.nomUtilisateur} />
              {profile.prenom && <Row label="Prénom" value={profile.prenom} />}
              {profile.nom && <Row label="Nom" value={profile.nom} />}
              <Row label="Email" value={profile.email} />
              <Row label="Téléphone" value={formatTelephone(profile.telephone)} />
            </dl>
          )}

          {onLogout && (
            <button type="button" className="prf-btn" onClick={onLogout}>
              Se déconnecter
            </button>
          )}
        </div>
      </main>
=======
    <div className="prf-page">
      <div className="prf-card">
        <a className="prf-back" href={backHref}>
          ← Retour
        </a>

        <div className="prf-hero">
          <Avatar src={profile?.photoProfil} name={name} size={120} />
          <h1>{name}</h1>
          {profile?.email && <p className="prf-chip">{profile.email}</p>}
          {loading && <p className="prf-loading">Mise à jour…</p>}
        </div>

        {!profile ? (
          <p className="prf-empty center">
            Aucune information de profil. Reconnecte-toi.
          </p>
        ) : (
          <dl className="prf-list">
            <Row label="Nom d'utilisateur" value={profile.nomUtilisateur} />
            {profile.prenom && <Row label="Prénom" value={profile.prenom} />}
            {profile.nom && <Row label="Nom" value={profile.nom} />}
            <Row label="Email" value={profile.email} />
            <Row label="Téléphone" value={formatTelephone(profile.telephone)} />
          </dl>
        )}

        {onLogout && (
          <button type="button" className="prf-btn" onClick={onLogout}>
            Se déconnecter
          </button>
        )}
      </div>
>>>>>>> origin/main
    </div>
  );
}
