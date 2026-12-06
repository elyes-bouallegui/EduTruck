// src/pages/Etudiant/InfosUniversiteBanner.jsx
// Bandeau à mettre sur le Dashboard : rappelle l'état de la demande « Informations université ».
import { Link } from "react-router-dom";
import { loadProfile } from "./profileStore";
import { STATUT, useDemandeDe } from "./utils/demandesUniversite";
import "./UniversityInfo.css";

const dateFr = (iso) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

export default function InfosUniversiteBanner({ displayName = "" }) {
  const email = loadProfile()?.email || displayName;
  const d = useDemandeDe(email);

  if (!d) {
    return (
      <div className="uni-banner none" role="status">
        <div>
          <strong>Complète tes informations universitaires</strong>
          <p>L'administration doit les valider pour t'affecter à ta classe.</p>
        </div>
        <Link to="/etudiant/informations" className="uni-btn small">Compléter maintenant</Link>
      </div>
    );
  }

  if (d.statut === STATUT.ATTENTE) {
    return (
      <div className="uni-banner wait" role="status">
        <div>
          <strong>Demande en cours de validation</strong>
          <p>Envoyée le {dateFr(d.envoyeLe)}. Tu seras rattaché à ta classe dès la validation.</p>
        </div>
        <Link to="/etudiant/informations" className="uni-btn small ghost">Voir ma demande</Link>
      </div>
    );
  }

  if (d.statut === STATUT.REFUSE) {
    return (
      <div className="uni-banner ko" role="alert">
        <div>
          <strong>Demande refusée</strong>
          <p>Motif : {d.motif}</p>
        </div>
        <Link to="/etudiant/informations" className="uni-btn small">Corriger et renvoyer</Link>
      </div>
    );
  }

  return (
    <div className="uni-banner ok" role="status">
      <div>
        <strong>Informations validées</strong>
        <p>Tu es rattaché à : {[d.niveau, d.section, d.groupe].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
  );
}