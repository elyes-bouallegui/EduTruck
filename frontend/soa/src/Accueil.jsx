import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getJeton, getRole, getNomAffiche, seDeconnecter } from "./clientEsb";
import "./Accueil.css";

const HOME_PATH = {
  etudiant: "/etudiant/dashboard",
  enseignant: "/enseignant",
  admin: "/admin/enseignants",
};

export default function Home() {
  const navigate = useNavigate();
  const role = getJeton() ? getRole() : "";

  const [on, setOn] = useState(false);
  const [pulling, setPulling] = useState(false);

  const toggle = () => {
    setPulling(true);
    setOn((v) => !v);
    setTimeout(() => setPulling(false), 350);
  };

  return (
    <div className={"lamp-page" + (on ? " on" : "")}>
      <p className="lamp-hint">
        {on ? "Tire pour éteindre" : "Tire la ficelle pour te connecter"}
      </p>

      <div className="lamp-layout">
        <div className="lamp-scene">
          <div className="lamp-cone" />
          <div className="lamp-floor" />
          <div className="lamp-shade" />
          <div className="lamp-pole" />
          <div className="lamp-base" />

          <button
            type="button"
            className={"lamp-string" + (pulling ? " pull" : "")}
            onClick={toggle}
            aria-pressed={on}
            aria-label={on ? "Éteindre la lampe" : "Allumer la lampe"}
          />
        </div>

        <div className="lamp-card" aria-hidden={!on}>
          <h1>EduTruck</h1>

          {role ? (
            <>
              <p className="lamp-who">Connecté : {getNomAffiche()}</p>
              <a
                className="lamp-btn"
                href={HOME_PATH[role] || "/"}
                tabIndex={on ? 0 : -1}
              >
                Continuer
              </a>
              <button
                type="button"
                className="lamp-btn grey"
                tabIndex={on ? 0 : -1}
                onClick={() => {
                  seDeconnecter();
                  navigate("/");
                }}
              >
                Déconnexion
              </button>
            </>
          ) : (
            <>
              <a className="lamp-btn" href="/login" tabIndex={on ? 0 : -1}>
                Connexion étudiant
              </a>
              <a
                className="lamp-btn"
                href="/enseignant/login"
                tabIndex={on ? 0 : -1}
              >
                Connexion enseignant
              </a>
              <a
                className="lamp-btn"
                href="/admin/login"
                tabIndex={on ? 0 : -1}
              >
                Connexion administrateur
              </a>
              <p className="lamp-signup">
                Pas de compte ?{" "}
                <a
                  className="lamp-link"
                  href="/register"
                  tabIndex={on ? 0 : -1}
                >
                  Inscription étudiant
                </a>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}