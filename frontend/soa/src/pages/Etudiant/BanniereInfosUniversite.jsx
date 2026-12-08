// src/pages/Etudiant/InfosUniversiteBanner.jsx
// Bandeau à mettre sur le Dashboard : rappelle l'état de la demande « Informations université ».
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { FILIERES } from "../../composants/donnees";
import { getIdUtilisateur } from "../../clientEsb";
import { obtenirEtudiant } from "../../clientEtudiants";
import { loadProfile } from "./stockageProfil";
import {
  STATUT,
  synchroniserDemandeServeur,
  useDemandeDe,
} from "./utils/demandesUniversite";
import "./InformationsUniversite.css";

const dateFr = (iso) =>
  new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const filiereShort = (code) =>
  FILIERES.find((f) => f.id === code)?.short || code;

const API_TO_LOCAL = {
  EN_ATTENTE: STATUT.ATTENTE,
  APPROUVE: STATUT.VALIDE,
  REFUSE: STATUT.REFUSE,
};

export default function InfosUniversiteBanner({ displayName = "" }) {
  const email = loadProfile()?.email || displayName;
  const idUtilisateur = getIdUtilisateur();
  const d = useDemandeDe(email, idUtilisateur);

  useEffect(() => {
    if (!idUtilisateur) return undefined;
    let off = false;
    obtenirEtudiant(idUtilisateur)
      .then(({ etudiant }) => {
        if (off || !etudiant) return;
        const st = API_TO_LOCAL[etudiant.statutAcademique];
        if (!st) return;
        synchroniserDemandeServeur({
          idUtilisateur,
          email,
          nomComplet: displayName,
          etablissement: etudiant.etablissement,
          numeroInscription: etudiant.numeroEtudiant,
          cin: etudiant.cin,
          dateNaissance: etudiant.dateNaissance,
          niveau: etudiant.niveau,
          section: etudiant.filiere,
          filiere: etudiant.filiere,
          specialite: etudiant.specialite,
          groupe: etudiant.groupe,
          anneeUniversitaire: etudiant.anneeUniversitaire,
          statut: st,
          motif: etudiant.motifRefus || "",
          envoyeLe: etudiant.updatedAt,
        });
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [idUtilisateur, email, displayName]);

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
        <p>
          Tu es rattaché à :{" "}
          {[
            d.niveau && `Niveau ${d.niveau}`,
            filiereShort(d.filiere || d.section),
            d.groupe,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
    </div>
  );
}