// src/pages/Etudiant/Parametres.jsx
import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import ChangePasswordForm from "../../composants/FormulaireChangementMotDePasse";
import { consulterProfil, getIdUtilisateur } from "../../clientEsb";
import { obtenirEtudiant } from "../../clientEtudiants";
import EtudiantLayout from "./MiseEnPageEtudiant";
import { useTheme } from "./utils/stockageTheme";
import "./Parametres.css";

const OPTIONS = [
  { valeur: "clair", titre: "Clair", texte: "Fond blanc, agréable en journée." },
  { valeur: "sombre", titre: "Sombre", texte: "Fond sombre, reposant pour les yeux le soir." },
  { valeur: "auto", titre: "Automatique", texte: "Suit le réglage de ton appareil." },
];

export default function Parametres({ displayName = "Étudiant", onLogout }) {
  const uid = useId().replace(/:/g, "");
  const [theme, setTheme] = useTheme();
  const [profile, setProfile] = useState(null);
  const [dossier, setDossier] = useState(null);

  useEffect(() => {
    let off = false;
    consulterProfil()
      .then((p) => {
        if (!off) setProfile(p);
      })
      .catch(() => {});

    const id = getIdUtilisateur();
    if (id) {
      obtenirEtudiant(id)
        .then(({ etudiant }) => {
          if (!off) setDossier(etudiant);
        })
        .catch(() => {});
    }
    return () => {
      off = true;
    };
  }, []);

  return (
    <EtudiantLayout active="parametres" displayName={displayName} onLogout={onLogout}>
      <div className="pg-head">
        <div className="pg-title">
          <h1>Paramètres</h1>
          <p>Personnalise ton espace EduTruck et gère la sécurité de ton compte.</p>
        </div>
      </div>

      <div className="prm-stack">
        <section className="panel prm-card" aria-labelledby={`prm-app-${uid}`}>
          <h2 id={`prm-app-${uid}`}>Apparence</h2>
          <p className="prm-sub">
            Choisis le thème de ton espace étudiant. Ton choix est conservé sur cet appareil.
          </p>

          <fieldset className="prm-options">
            <legend className="prm-legend">Thème</legend>

            {OPTIONS.map((o) => (
              <label key={o.valeur} className={`prm-option${theme === o.valeur ? " on" : ""}`}>
                <input
                  type="radio"
                  name="theme"
                  value={o.valeur}
                  checked={theme === o.valeur}
                  onChange={() => setTheme(o.valeur)}
                />
                <span className={`prm-preview ${o.valeur}`} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="prm-name">{o.titre}</span>
                <span className="prm-desc">{o.texte}</span>
              </label>
            ))}
          </fieldset>
        </section>

        <div className="prm-two-col">
          <section className="panel prm-card" aria-labelledby={`prm-acc-${uid}`}>
            <h2 id={`prm-acc-${uid}`}>Mon compte &amp; scolarité</h2>
            <p className="prm-sub">Informations liées à ton profil étudiant.</p>

            <dl className="prm-account-grid">
              <div>
                <dt>Nom d&apos;utilisateur</dt>
                <dd>{profile?.nomUtilisateur || displayName}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{profile?.email || "—"}</dd>
              </div>
              <div>
                <dt>Téléphone</dt>
                <dd>{profile?.telephone || "Non renseigné"}</dd>
              </div>
              <div>
                <dt>N° étudiant</dt>
                <dd>{dossier?.numeroEtudiant || "Non attribué"}</dd>
              </div>
              <div>
                <dt>Classe</dt>
                <dd>
                  {dossier?.filiere
                    ? [
                        dossier.niveau && `Niv.${dossier.niveau}`,
                        dossier.filiere,
                        dossier.groupe,
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : "Dossier non complété"}
                </dd>
              </div>
              <div>
                <dt>Statut dossier</dt>
                <dd>{dossier?.statutAcademique || "NON_RENSEIGNE"}</dd>
              </div>
            </dl>

            <div className="prm-links">
              <Link to="/profil" className="prm-link-btn">
                Mon profil
              </Link>
              <Link to="/etudiant/informations" className="prm-link-btn ghost">
                Informations universitaires
              </Link>
            </div>
          </section>

          <section className="panel prm-card prm-sec-card" aria-labelledby={`prm-sec-${uid}`}>
            <h2 id={`prm-sec-${uid}`} className="visually-hidden">
              Sécurité du compte
            </h2>
            <ChangePasswordForm heading="Sécurité · Changer mon mot de passe" />
          </section>
        </div>
      </div>
    </EtudiantLayout>
  );
}
