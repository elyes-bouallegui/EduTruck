// src/pages/Administrateur/StudentRequests.jsx
// Demandes « Informations université » des étudiants : vue unifiée via EtudiantsPrivateList.
import { STATUT, useDemandes } from "../Etudiant/utils/demandesUniversite";
import AdminHeader from "./EnTeteAdmin";
import EtudiantsPrivateList from "./ListeEtudiantsPrivee";
import "./DemandesEtudiants.css";

export default function StudentRequests({ onLogout }) {
  const liste = useDemandes();
  const enCours = liste.filter((d) => d.statut === STATUT.ATTENTE).length;

  return (
    <div className="dem-page">
      <AdminHeader onLogout={onLogout} />

      <main id="admin-main" tabIndex={-1}>
        <h1 className="dem-title">
          Gère les demandes,{" "}
          <span className="dem-pill">
            {enCours} {enCours > 1 ? "demandes" : "demande"} en cours
          </span>
          .
        </h1>
        <p className="dem-lead">
          Valide ou refuse les demandes « Informations université » pour
          rattacher chaque étudiant à sa classe.
        </p>

        <EtudiantsPrivateList />
      </main>
    </div>
  );
}