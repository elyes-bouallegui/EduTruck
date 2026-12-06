// src/pages/Etudiant/UniversityInfo.jsx
// Page « Informations universitaires » : l'étudiant la remplit après sa connexion.
// Il peut l'ignorer (« Plus tard ») : elle revient à la connexion suivante tant qu'elle n'est pas envoyée.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import EtudiantLayout from "./EtudiantLayout";
import { loadProfile, saveProfile } from "./profileStore";
import {
  STATUT,
  anneeUniversitaireCourante,
  envoyerDemande,
  useDemandeDe,
} from "./utils/demandesUniversite";
import "./UniversityInfo.css";

const ETABLISSEMENT = "ISSAT Kasserine";

// Niveaux et sections de l'ISSAT Kasserine (à ajuster si besoin)
const NIVEAUX = ["LN1", "LN2", "LN3", "Mastère 1", "Mastère 2"];

const SECTIONS_LICENCE = [
  "GLSI", // Génie logiciel et systèmes d'information
  "ISI",  // Ingénierie des systèmes d'information
  "TIC",  // Technologies de l'information et de la communication
  "EEA",  // Électronique, électrotechnique et automatisme
];

const SECTIONS_MASTERE = [
  "SEER",  // Mastère pro. Système électrique et énergie renouvelable
  "MITI",  // Mastère pro. Génie mécanique : matériaux d'ingénierie et techniques d'industrialisation
  "Nanomatériaux et systèmes embarqués", // Mastère de recherche
];

// Sections ouvertes pour chaque niveau
const SECTIONS_PAR_NIVEAU = {
  LN1: SECTIONS_LICENCE,
  LN2: SECTIONS_LICENCE,
  LN3: SECTIONS_LICENCE,
  "Mastère 1": SECTIONS_MASTERE,
  "Mastère 2": SECTIONS_MASTERE,
};

// Groupes proposés (à ajuster selon l'ISSAT Kasserine)
const GROUPES = ["Groupe 1", "Groupe 2", "Groupe 3", "Groupe 4"];

const CHAMPS = ["etablissement", "numeroInscription", "cin", "dateNaissance", "niveau", "section", "groupe", "anneeUniversitaire"];

const dateFr = (iso) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// « 2003-05-14 » -> « 14/05/2003 » (sans passer par Date : pas de décalage de fuseau horaire)
const naissanceFr = (v) => (v ? v.split("-").reverse().join("/") : "—");

function verifier(f) {
  const e = {};
  if (f.etablissement.trim().length < 2) e.etablissement = "Indique ton établissement.";
  if (!/^[A-Za-z0-9\-/]{3,20}$/.test(f.numeroInscription.trim()))
    e.numeroInscription = "3 à 20 caractères (lettres, chiffres, - ou /).";
  if (!/^\d{8}$/.test(f.cin.trim())) e.cin = "Le CIN comporte 8 chiffres.";

  const d = new Date(f.dateNaissance);
  const age = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
  if (!f.dateNaissance || isNaN(d)) e.dateNaissance = "Indique ta date de naissance.";
  else if (age < 15 || age > 70) e.dateNaissance = "Date de naissance non valide.";

  if (!f.niveau) e.niveau = "Choisis ton niveau.";
  if (!f.section) e.section = "Choisis ta section.";
  if (!f.groupe) e.groupe = "Choisis ton groupe.";
  return e;
}

export default function UniversityInfo({ displayName = "Étudiant", onLogout }) {
  const navigate = useNavigate();
  const profil = loadProfile();
  const email = profil?.email || displayName;
  const demande = useDemandeDe(email);

  const [form, setForm] = useState(() => ({
    etablissement: ETABLISSEMENT,
    numeroInscription: demande?.numeroInscription || "",
    cin: demande?.cin || "",
    dateNaissance: demande?.dateNaissance || "",
    niveau: demande?.niveau || "",
    section: demande?.section || "",
    groupe: demande?.groupe || "",
    anneeUniversitaire: anneeUniversitaireCourante(),
  }));
  const [erreurs, setErreurs] = useState({});
  const [erreurServeur, setErreurServeur] = useState("");

  // Une fois validée, la classe est gardée dans le profil (utile aux autres pages)
  useEffect(() => {
    if (demande?.statut === STATUT.VALIDE) saveProfile({ niveau: demande.niveau, section: demande.section, groupe: demande.groupe });
  }, [demande]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErreurs((er) => ({ ...er, [k]: undefined }));
  };

  // Changer de niveau remet la section à zéro (elle dépend du niveau)
  const changerNiveau = (e) => {
    const niveau = e.target.value;
    setForm((f) => ({ ...f, niveau, section: "" }));
    setErreurs((er) => ({ ...er, niveau: undefined, section: undefined }));
  };

  const sectionsDisponibles = SECTIONS_PAR_NIVEAU[form.niveau] || [];

  const envoyer = (e) => {
    e.preventDefault();
    const er = verifier(form);
    setErreurs(er);
    if (Object.keys(er).length) return;

    try {
      envoyerDemande({
        email,
        nomComplet: displayName,
        ...Object.fromEntries(CHAMPS.map((k) => [k, form[k].trim()])),
      });
      setErreurServeur("");
    } catch (err) {
      setErreurServeur(err.message);
    }
  };

  const plusTard = () => navigate("/etudiant/dashboard");

  /* ---------- Vue « suivi » : demande en cours ou validée ---------- */
  if (demande && demande.statut !== STATUT.REFUSE) {
    const valide = demande.statut === STATUT.VALIDE;

    return (
      <EtudiantLayout active="informations" displayName={displayName} onLogout={onLogout}>
        <div className="pg-head">
          <div className="pg-title">
            <h1>Informations universitaires</h1>
            <p>Suivi de ta demande auprès de l'administration.</p>
          </div>
        </div>

        <section className="panel uni-card">
          <div className="uni-status-row">
            <span className={`uni-chip ${valide ? "ok" : "wait"}`}>{valide ? "Validée" : "En cours"}</span>
            <span className="uni-muted">
              {valide && demande.traiteLe
                ? `Validée le ${dateFr(demande.traiteLe)}`
                : `Envoyée le ${dateFr(demande.envoyeLe)}`}
            </span>
          </div>

          <p className="uni-lead">
            {valide ? (
              <>Tu es rattaché à <b>{demande.niveau} · {demande.section}{demande.groupe ? ` · ${demande.groupe}` : ""}</b>. Tes matières et tes notes s'afficheront selon cette classe.</>
            ) : (
              <>Ta demande est en cours de validation. Tu seras rattaché à ta classe dès que l'administrateur l'aura validée.</>
            )}
          </p>

          <dl className="uni-recap">
            <div><dt>Établissement</dt><dd>{demande.etablissement}</dd></div>
            <div><dt>N° d'inscription</dt><dd>{demande.numeroInscription}</dd></div>
            <div><dt>CIN</dt><dd>{demande.cin}</dd></div>
            <div><dt>Date de naissance</dt><dd>{naissanceFr(demande.dateNaissance)}</dd></div>
            <div><dt>Niveau</dt><dd>{demande.niveau}</dd></div>
            <div><dt>Section</dt><dd>{demande.section}</dd></div>
            <div><dt>Groupe</dt><dd>{demande.groupe || "—"}</dd></div>
            <div><dt>Année universitaire</dt><dd>{demande.anneeUniversitaire}</dd></div>
          </dl>

          <div className="uni-actions">
            <button type="button" className="uni-btn" onClick={plusTard}>Retour au tableau de bord</button>
          </div>
        </section>
      </EtudiantLayout>
    );
  }

  /* ---------- Vue « formulaire » : première fois, ou demande refusée ---------- */
  return (
    <EtudiantLayout active="informations" displayName={displayName} onLogout={onLogout}>
      <div className="pg-head">
        <div className="pg-title">
          <h1>Informations universitaires</h1>
          <p>Complète ces informations : l'administration les validera pour t'affecter à ta classe.</p>
        </div>
      </div>

      <form className="panel uni-card" onSubmit={envoyer} noValidate>
        {demande?.statut === STATUT.REFUSE && (
          <p className="uni-refus" role="alert">
            <b>Ta demande a été refusée.</b> Motif : {demande.motif}. Corrige tes informations puis renvoie-les.
          </p>
        )}

        <div className="uni-grid">
          <label className="uni-f full">
            <span>Établissement</span>
            <input id="etablissement" name="etablissement" value={form.etablissement} readOnly
                   autoComplete="organization" />
            {erreurs.etablissement && <small className="uni-err">{erreurs.etablissement}</small>}
          </label>

          <label className="uni-f">
            <span>Numéro d'inscription</span>
            <input id="numeroInscription" name="numeroInscription" value={form.numeroInscription} onChange={set("numeroInscription")}
                   placeholder="Ex : 21GLSI042" autoComplete="off" />
            {erreurs.numeroInscription && <small className="uni-err">{erreurs.numeroInscription}</small>}
          </label>

          <label className="uni-f">
            <span>CIN</span>
            <input id="cin" name="cin" value={form.cin} onChange={set("cin")} inputMode="numeric"
                   maxLength={8} placeholder="8 chiffres" autoComplete="off" />
            {erreurs.cin && <small className="uni-err">{erreurs.cin}</small>}
          </label>

          <label className="uni-f">
            <span>Date de naissance</span>
            <input id="dateNaissance" name="dateNaissance" type="date" value={form.dateNaissance}
                   onChange={set("dateNaissance")} max={new Date().toISOString().slice(0, 10)} autoComplete="bday" />
            {erreurs.dateNaissance && <small className="uni-err">{erreurs.dateNaissance}</small>}
          </label>

          <label className="uni-f">
            <span>Année universitaire</span>
            <select id="anneeUniversitaire" name="anneeUniversitaire" value={form.anneeUniversitaire} onChange={set("anneeUniversitaire")}>
              <option value={form.anneeUniversitaire}>{form.anneeUniversitaire}</option>
            </select>
          </label>

          <label className="uni-f">
            <span>Niveau</span>
            <select id="niveau" name="niveau" value={form.niveau} onChange={changerNiveau}>
              <option value="">Choisir…</option>
              {NIVEAUX.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            {erreurs.niveau && <small className="uni-err">{erreurs.niveau}</small>}
          </label>

          <label className="uni-f">
            <span>Section</span>
            <select id="section" name="section" value={form.section} onChange={set("section")} disabled={!form.niveau}>
              <option value="">{form.niveau ? "Choisir…" : "Choisis d'abord ton niveau"}</option>
              {sectionsDisponibles.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {erreurs.section && <small className="uni-err">{erreurs.section}</small>}
          </label>

          <label className="uni-f">
            <span>Groupe</span>
            <select id="groupe" name="groupe" value={form.groupe} onChange={set("groupe")}>
              <option value="">Choisir…</option>
              {GROUPES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            {erreurs.groupe && <small className="uni-err">{erreurs.groupe}</small>}
          </label>
        </div>

        {erreurServeur && <p className="uni-refus" role="alert">{erreurServeur}</p>}

        <div className="uni-actions">
          <button type="submit" className="uni-btn">Envoyer ma demande</button>
          <button type="button" className="uni-btn ghost" onClick={plusTard}>Plus tard</button>
        </div>
        <p className="uni-muted">
          Tu peux ignorer cette étape et accéder à ton tableau de bord : elle te sera redemandée à ta prochaine connexion.
        </p>
      </form>
    </EtudiantLayout>
  );
}