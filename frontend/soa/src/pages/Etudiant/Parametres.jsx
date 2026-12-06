// src/pages/Etudiant/Parametres.jsx
// Page « Paramètres » de l'étudiant : pour l'instant, l'apparence (clair, sombre, automatique).
import EtudiantLayout from "./EtudiantLayout";
import { useTheme } from "./utils/themeStore";
import "./Parametres.css";

const OPTIONS = [
  { valeur: "clair", titre: "Clair", texte: "Fond blanc, agréable en journée." },
  { valeur: "sombre", titre: "Sombre", texte: "Fond sombre, reposant pour les yeux le soir." },
  { valeur: "auto", titre: "Automatique", texte: "Suit le réglage de ton appareil." },
];

export default function Parametres({ displayName = "Étudiant", onLogout }) {
  const [theme, setTheme] = useTheme();

  return (
    <EtudiantLayout active="parametres" displayName={displayName} onLogout={onLogout}>
      <div className="pg-head">
        <div className="pg-title">
          <h1>Paramètres</h1>
          <p>Personnalise ton espace EduTruck.</p>
        </div>
      </div>

      <section className="panel prm-card">
        <h2>Apparence</h2>
        <p className="prm-sub">Choisis le thème de ton espace étudiant. Ton choix est conservé sur cet appareil.</p>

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
    </EtudiantLayout>
  );
}