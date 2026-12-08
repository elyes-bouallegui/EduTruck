// src/pages/Etudiant/UniversityInfo.jsx
// Page « Informations universitaires » : synchronisation réelle avec etudiants-service + demandesUniversite.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import EtudiantLayout from "./MiseEnPageEtudiant";
import { FILIERES, NIVEAUX as BACKEND_NIVEAUX } from "../../composants/donnees";
import { getIdUtilisateur } from "../../clientEsb";
import {
  creerEtudiant,
  modifierEtudiant,
  obtenirEtudiant,
  soumettreProfil,
} from "../../clientEtudiants";
import { loadProfile, saveProfile } from "./stockageProfil";
import {
  STATUT,
  anneeUniversitaireCourante,
  envoyerDemande,
  synchroniserDemandeServeur,
  useDemandeDe,
} from "./utils/demandesUniversite";
import "./InformationsUniversite.css";

const ETABLISSEMENT = "ISSAT Kasserine";

const NIVEAUX_LABELS = {
  1: "1ère année (Licence)",
  2: "2ème année (Licence)",
  3: "3ème année (Licence)",
  M: "Mastère",
};

const API_TO_LOCAL_STATUT = {
  EN_ATTENTE: STATUT.ATTENTE,
  APPROUVE: STATUT.VALIDE,
  REFUSE: STATUT.REFUSE,
};

const dateFr = (iso) =>
  new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const naissanceFr = (v) => (v ? String(v).split("-").reverse().join("/") : "—");

const filiereNom = (id) => FILIERES.find((f) => f.id === id)?.short || id;
const niveauNom = (id) => NIVEAUX_LABELS[id] || id;

function verifier(f) {
  const e = {};
  if (f.etablissement.trim().length < 2)
    e.etablissement = "Indique ton établissement.";
  if (!/^[A-Za-z0-9\-/]{3,20}$/.test(f.numeroInscription.trim()))
    e.numeroInscription = "3 à 20 caractères (lettres, chiffres, - ou /).";
  if (!/^\d{8}$/.test(f.cin.trim())) e.cin = "Le CIN comporte 8 chiffres.";

  const d = new Date(f.dateNaissance);
  const age = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
  if (!f.dateNaissance || Number.isNaN(d.getTime()))
    e.dateNaissance = "Indique ta date de naissance.";
  else if (age < 15 || age > 70)
    e.dateNaissance = "Date de naissance non valide.";

  if (!f.niveau) e.niveau = "Choisis ton niveau.";
  if (!f.filiere) e.filiere = "Choisis ta filière.";
  if (!f.specialite) e.specialite = "Choisis ta spécialité.";
  return e;
}

export default function UniversityInfo({ displayName = "Étudiant", onLogout }) {
  const navigate = useNavigate();
  const profil = loadProfile();
  const email = profil?.email || displayName;
  const idUtilisateur = getIdUtilisateur();
  const demande = useDemandeDe(email, idUtilisateur);

  const [dossierExiste, setDossierExiste] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(() => ({
    etablissement: demande?.etablissement || ETABLISSEMENT,
    numeroInscription: demande?.numeroInscription || "",
    cin: demande?.cin || "",
    dateNaissance: demande?.dateNaissance || "",
    niveau: demande?.niveau || "",
    filiere: demande?.filiere || "",
    specialite: demande?.specialite || "",
    anneeUniversitaire: anneeUniversitaireCourante(),
  }));
  const [erreurs, setErreurs] = useState({});
  const [erreurServeur, setErreurServeur] = useState("");

  // Synchronise avec etudiants-service (port 3006)
  useEffect(() => {
    if (!idUtilisateur) return undefined;
    let off = false;
    obtenirEtudiant(idUtilisateur)
      .then(({ etudiant }) => {
        if (off || !etudiant) return;
        setDossierExiste(true);
        setForm((prev) => ({
          etablissement: etudiant.etablissement || prev.etablissement,
          numeroInscription:
            etudiant.numeroEtudiant || prev.numeroInscription,
          cin: etudiant.cin || prev.cin,
          dateNaissance: etudiant.dateNaissance || prev.dateNaissance,
          niveau: etudiant.niveau || prev.niveau,
          filiere: etudiant.filiere || prev.filiere,
          specialite: etudiant.specialite || prev.specialite,
          anneeUniversitaire:
            etudiant.anneeUniversitaire || prev.anneeUniversitaire,
        }));

        const localStatut = API_TO_LOCAL_STATUT[etudiant.statutAcademique];
        if (localStatut) {
          synchroniserDemandeServeur({
            idUtilisateur,
            email,
            nomComplet: displayName,
            etablissement: etudiant.etablissement || ETABLISSEMENT,
            numeroInscription: etudiant.numeroEtudiant,
            cin: etudiant.cin,
            dateNaissance: etudiant.dateNaissance,
            niveau: etudiant.niveau,
            section: etudiant.filiere,
            filiere: etudiant.filiere,
            specialite: etudiant.specialite,
            groupe: etudiant.groupe,
            anneeUniversitaire: etudiant.anneeUniversitaire,
            statut: localStatut,
            motif: etudiant.motifRefus || "",
            envoyeLe: etudiant.updatedAt,
          });
        }
      })
      .catch(() => {
        /* Dossier inexistant ou service hors ligne : reste en mode création locale + SOAP */
      });
    return () => {
      off = true;
    };
  }, [idUtilisateur, email, displayName]);

  // Une fois validée, la classe est gardée dans le profil (utile aux autres pages)
  useEffect(() => {
    if (demande?.statut === STATUT.VALIDE) {
      saveProfile({
        niveau: demande.niveau,
        section: demande.section || demande.filiere,
        filiere: demande.filiere || demande.section,
        specialite: demande.specialite,
        groupe: demande.groupe,
      });
    }
  }, [demande]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErreurs((er) => ({ ...er, [k]: undefined }));
  };

  const filieresDisponibles = form.niveau
    ? FILIERES.filter((f) => f.niveaux.includes(form.niveau))
    : [];
  const filiereObj = filieresDisponibles.find((f) => f.id === form.filiere);
  const specialitesDisponibles = filiereObj?.specialites || [];

  const changerNiveau = (e) => {
    const niveau = e.target.value;
    setForm((f) => ({ ...f, niveau, filiere: "", specialite: "" }));
    setErreurs((er) => ({
      ...er,
      niveau: undefined,
      filiere: undefined,
      specialite: undefined,
    }));
  };

  const changerFiliere = (e) => {
    const filiere = e.target.value;
    const fObj = FILIERES.find((f) => f.id === filiere);
    const autoSpec =
      fObj?.specialites.length === 1 ? fObj.specialites[0] : "";
    setForm((f) => ({ ...f, filiere, specialite: autoSpec }));
    setErreurs((er) => ({ ...er, filiere: undefined, specialite: undefined }));
  };

  const envoyer = async (e) => {
    e.preventDefault();
    const er = verifier(form);
    setErreurs(er);
    if (Object.keys(er).length) return;

    setSaving(true);
    setErreurServeur("");
    try {
      const payload = {
        etablissement: form.etablissement.trim(),
        numeroEtudiant: form.numeroInscription.trim(),
        cin: form.cin.trim(),
        dateNaissance: form.dateNaissance.trim(),
        niveau: form.niveau,
        filiere: form.filiere,
        specialite: form.specialite,
        anneeUniversitaire: form.anneeUniversitaire,
      };

      let etudiantApi = null;
      if (idUtilisateur) {
        if (dossierExiste) {
          await modifierEtudiant(payload);
        } else {
          await creerEtudiant(payload);
          setDossierExiste(true);
        }
        const sub = await soumettreProfil();
        etudiantApi = sub.etudiant;
      }

      envoyerDemande({
        idUtilisateur,
        email,
        nomComplet: displayName,
        etablissement: payload.etablissement,
        numeroInscription: payload.numeroEtudiant,
        cin: payload.cin,
        dateNaissance: payload.dateNaissance,
        niveau: payload.niveau,
        section: payload.filiere,
        filiere: payload.filiere,
        specialite: payload.specialite,
        groupe: etudiantApi?.groupe || "",
        anneeUniversitaire: payload.anneeUniversitaire,
      });
    } catch (err) {
      setErreurServeur(err?.message || "Envoi impossible.");
    } finally {
      setSaving(false);
    }
  };

  const plusTard = () => navigate("/etudiant/dashboard");

  /* ---------- Vue « suivi » : demande en cours ou validée ---------- */
  if (demande && demande.statut !== STATUT.REFUSE) {
    const valide = demande.statut === STATUT.VALIDE;

    return (
      <EtudiantLayout
        active="informations"
        displayName={displayName}
        onLogout={onLogout}
      >
        <div className="pg-head">
          <div className="pg-title">
            <h1>Informations universitaires</h1>
            <p>Suivi de ta demande auprès de l&apos;administration.</p>
          </div>
        </div>

        <section className="panel uni-card">
          <div className="uni-status-row">
            <span className={`uni-chip ${valide ? "ok" : "wait"}`}>
              {valide ? "Validée" : "En cours"}
            </span>
            <span className="uni-muted">
              {valide && demande.traiteLe
                ? `Validée le ${dateFr(demande.traiteLe)}`
                : `Envoyée le ${dateFr(demande.envoyeLe)}`}
            </span>
          </div>

          <p className="uni-lead">
            {valide ? (
              <>
                Tu es rattaché à{" "}
                <b>
                  {niveauNom(demande.niveau)} ·{" "}
                  {filiereNom(demande.filiere || demande.section)}
                  {demande.specialite ? ` · ${demande.specialite}` : ""}
                  {demande.groupe ? ` · ${demande.groupe}` : ""}
                </b>
                . Tes matières et tes notes s&apos;afficheront selon cette classe.
              </>
            ) : (
              <>
                Ton dossier est soumis pour validation (
                {demande.groupe || "groupe affecté automatiquement"}). Tu seras
                rattaché officiellement dès l&apos;approbation de
                l&apos;administration.
              </>
            )}
          </p>

          <dl className="uni-recap">
            <div>
              <dt>Établissement</dt>
              <dd>{demande.etablissement}</dd>
            </div>
            <div>
              <dt>N° étudiant</dt>
              <dd>{demande.numeroInscription}</dd>
            </div>
            <div>
              <dt>CIN</dt>
              <dd>{demande.cin}</dd>
            </div>
            <div>
              <dt>Date de naissance</dt>
              <dd>{naissanceFr(demande.dateNaissance)}</dd>
            </div>
            <div>
              <dt>Niveau</dt>
              <dd>{niveauNom(demande.niveau)}</dd>
            </div>
            <div>
              <dt>Filière</dt>
              <dd>{filiereNom(demande.filiere || demande.section)}</dd>
            </div>
            <div>
              <dt>Spécialité</dt>
              <dd>{demande.specialite || "—"}</dd>
            </div>
            <div>
              <dt>Groupe</dt>
              <dd>{demande.groupe || "Affectation automatique"}</dd>
            </div>
            <div>
              <dt>Année universitaire</dt>
              <dd>{demande.anneeUniversitaire}</dd>
            </div>
          </dl>

          <div className="uni-actions">
            <button type="button" className="uni-btn" onClick={plusTard}>
              Retour au tableau de bord
            </button>
          </div>
        </section>
      </EtudiantLayout>
    );
  }

  /* ---------- Vue « formulaire » : première fois, ou demande refusée ---------- */
  return (
    <EtudiantLayout
      active="informations"
      displayName={displayName}
      onLogout={onLogout}
    >
      <div className="pg-head">
        <div className="pg-title">
          <h1>Informations universitaires</h1>
          <p>
            Complète ton dossier : le service étudiants t&apos;affectera un groupe
            et le soumettra à l&apos;administration.
          </p>
        </div>
      </div>

      <form className="panel uni-card" onSubmit={envoyer} noValidate>
        {demande?.statut === STATUT.REFUSE && (
          <p className="uni-refus" role="alert">
            <b>Ta demande a été refusée.</b> Motif : {demande.motif}. Corrige
            tes informations puis renvoie-les.
          </p>
        )}

        <div className="uni-grid">
          <label className="uni-f full">
            <span>Établissement</span>
            <input
              id="etablissement"
              name="etablissement"
              value={form.etablissement}
              readOnly
              autoComplete="organization"
            />
            {erreurs.etablissement && (
              <small className="uni-err">{erreurs.etablissement}</small>
            )}
          </label>

          <label className="uni-f">
            <span>Numéro d&apos;inscription</span>
            <input
              id="numeroInscription"
              name="numeroInscription"
              value={form.numeroInscription}
              onChange={set("numeroInscription")}
              placeholder="Ex : ETU-2026-042"
              autoComplete="off"
            />
            {erreurs.numeroInscription && (
              <small className="uni-err">{erreurs.numeroInscription}</small>
            )}
          </label>

          <label className="uni-f">
            <span>CIN</span>
            <input
              id="cin"
              name="cin"
              value={form.cin}
              onChange={set("cin")}
              inputMode="numeric"
              maxLength={8}
              placeholder="8 chiffres"
              autoComplete="off"
            />
            {erreurs.cin && <small className="uni-err">{erreurs.cin}</small>}
          </label>

          <label className="uni-f">
            <span>Date de naissance</span>
            <input
              id="dateNaissance"
              name="dateNaissance"
              type="date"
              value={form.dateNaissance}
              onChange={set("dateNaissance")}
              max={new Date().toISOString().slice(0, 10)}
              autoComplete="bday"
            />
            {erreurs.dateNaissance && (
              <small className="uni-err">{erreurs.dateNaissance}</small>
            )}
          </label>

          <label className="uni-f">
            <span>Année universitaire</span>
            <select
              id="anneeUniversitaire"
              name="anneeUniversitaire"
              value={form.anneeUniversitaire}
              onChange={set("anneeUniversitaire")}
            >
              <option value={form.anneeUniversitaire}>
                {form.anneeUniversitaire}
              </option>
            </select>
          </label>

          <label className="uni-f">
            <span>Niveau</span>
            <select id="niveau" name="niveau" value={form.niveau} onChange={changerNiveau}>
              <option value="">Choisir…</option>
              {BACKEND_NIVEAUX.map((n) => (
                <option key={n.id} value={n.id}>
                  {NIVEAUX_LABELS[n.id] || n.label}
                </option>
              ))}
            </select>
            {erreurs.niveau && <small className="uni-err">{erreurs.niveau}</small>}
          </label>

          <label className="uni-f">
            <span>Filière</span>
            <select
              id="filiere"
              name="filiere"
              value={form.filiere}
              onChange={changerFiliere}
              disabled={!form.niveau}
            >
              <option value="">
                {form.niveau ? "Choisir…" : "Choisis d'abord ton niveau"}
              </option>
              {filieresDisponibles.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.short} — {f.nom}
                </option>
              ))}
            </select>
            {erreurs.filiere && (
              <small className="uni-err">{erreurs.filiere}</small>
            )}
          </label>

          <label className="uni-f full">
            <span>Spécialité</span>
            <select
              id="specialite"
              name="specialite"
              value={form.specialite}
              onChange={set("specialite")}
              disabled={!form.filiere}
            >
              <option value="">
                {form.filiere ? "Choisir…" : "Choisis d'abord ta filière"}
              </option>
              {specialitesDisponibles.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
            {erreurs.specialite && (
              <small className="uni-err">{erreurs.specialite}</small>
            )}
          </label>
        </div>

        {erreurServeur && (
          <p className="uni-refus" role="alert">
            {erreurServeur}
          </p>
        )}

        <div className="uni-actions">
          <button type="submit" className="uni-btn" disabled={saving}>
            {saving ? "Envoi en cours…" : "Envoyer ma demande"}
          </button>
          <button type="button" className="uni-btn ghost" onClick={plusTard}>
            Plus tard
          </button>
        </div>
        <p className="uni-muted">
          Le groupe est attribué automatiquement par le service étudiants lors de
          la soumission.
        </p>
      </form>
    </EtudiantLayout>
  );
}
