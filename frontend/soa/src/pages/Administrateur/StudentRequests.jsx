// src/pages/Administrateur/StudentRequests.jsx
// Demandes « Informations université » des étudiants : l'admin valide ou refuse.
// Même design que la page Enseignants : en-tête AdminHeader, titre avec pastille, carte blanche.
import { Fragment, useMemo, useState } from "react";
import {
  useDemandes,
  validerDemande,
  refuserDemande,
  STATUT,
} from "../Etudiant/utils/demandesUniversite";
import AdminHeader from "./AdminHeader";
import { traiterProfil } from "../../clientEtudiants";
import { useAdminNotifications } from "./adminNotifications";
import "./StudentRequests.css";

const TABS = [
  [STATUT.ATTENTE, "En cours"],
  [STATUT.VALIDE, "Validées"],
  [STATUT.REFUSE, "Refusées"],
];

const LIBELLE = {
  [STATUT.ATTENTE]: "En cours",
  [STATUT.VALIDE]: "Validée",
  [STATUT.REFUSE]: "Refusée",
};
const STYLE_CHIP = {
  [STATUT.ATTENTE]: "wait",
  [STATUT.VALIDE]: "ok",
  [STATUT.REFUSE]: "ko",
};

const dateFr = (iso) =>
  new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const jourFr = (iso) => new Date(iso).toLocaleDateString("fr-FR");

// « LN3 · GLSI · Groupe 2 » (le groupe peut manquer sur les anciennes demandes)
const classe = (d) =>
  [d.niveau, d.section, d.groupe].filter(Boolean).join(" · ");

const naissanceFr = (v) => (v ? v.split("-").reverse().join("/") : "—");

export default function StudentRequests({ onLogout }) {
  const [refusEnCours, setRefusEnCours] = useState(false);

  const liste = useDemandes();
  const { pushNotification } = useAdminNotifications();
  const [tab, setTab] = useState(STATUT.ATTENTE);
  const [filtre, setFiltre] = useState("");
  const [detail, setDetail] = useState(null); // demande dont les détails sont affichés
  const [refus, setRefus] = useState(null);
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");

  const compte = (st) => liste.filter((d) => d.statut === st).length;
  const enCours = compte(STATUT.ATTENTE);

  const visibles = useMemo(() => {
    const q = filtre.trim().toLowerCase();
    return liste
      .filter((d) => d.statut === tab)
      .filter(
        (d) =>
          !q ||
          `${d.nomComplet} ${d.email} ${d.numeroInscription} ${d.niveau} ${d.section} ${d.groupe || ""}`
            .toLowerCase()
            .includes(q),
      )
      .sort((a, b) => b.envoyeLe.localeCompare(a.envoyeLe));
  }, [liste, tab, filtre]);

  const valider = (d) => {
    if (
      !window.confirm(
        `Valider la demande de ${d.nomComplet} ?\nIl sera rattaché à ${classe(d)}.`,
      )
    )
      return;
    validerDemande(d.id);
    pushNotification(
      "Demande validée",
      `${d.nomComplet} rattaché à ${classe(d)}.`,
    );
    setInfo(`${d.nomComplet} est rattaché à ${classe(d)}.`);
  };

  const confirmerRefus = async () => {
    if (refusEnCours) return;

    if (motif.trim().length < 5) {
      setErreur("Indiquez un motif (5 caractères minimum).");
      return;
    }

    const idUtilisateur = Number(refus.idUtilisateur);
    if (!Number.isInteger(idUtilisateur) || idUtilisateur <= 0) {
      setErreur("Identifiant de l'étudiant introuvable dans cette demande.");
      return;
    }

    setRefusEnCours(true);
    setErreur("");

    try {
      await traiterProfil({
        idUtilisateur,
        decision: "REFUSE",
        motifRefus: motif.trim(),
      });

      await refuserDemande(refus.id, motif.trim());

      pushNotification(
        "Demande refusée",
        `Demande de ${refus.nomComplet} refusée.`,
      );
      setInfo(
        `Demande de ${refus.nomComplet} refusée. L'étudiant verra le motif.`,
      );

      setRefus(null);
      setMotif("");
    } catch (err) {
      setErreur(err.message || "Impossible de refuser cette demande.");
    } finally {
      setRefusEnCours(false);
    }
  };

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

        <section className="dem-card" aria-label="Demandes des étudiants">
          <div className="dem-card-head">
            <div className="dem-card-title">
              <h2>Demandes</h2>
              <span className="dem-count">{liste.length}</span>
            </div>
            <input
              type="search"
              className="dem-search"
              placeholder="Rechercher…"
              aria-label="Rechercher une demande"
              value={filtre}
              onChange={(e) => setFiltre(e.target.value)}
            />
          </div>

          <div className="dem-tabs" role="tablist">
            {TABS.map(([st, nom]) => (
              <button
                key={st}
                type="button"
                role="tab"
                aria-selected={tab === st}
                className={`dem-tab${tab === st ? " on" : ""}`}
                onClick={() => setTab(st)}
              >
                {nom} <span>{compte(st)}</span>
              </button>
            ))}
          </div>

          {info && (
            <p className="dem-info" role="status">
              {info}
            </p>
          )}

          {visibles.length === 0 ? (
            <p className="dem-empty">Aucune demande dans cette catégorie.</p>
          ) : (
            <div className="dem-table-wrap">
              <table className="dem-table">
                <thead>
                  <tr>
                    <th>Étudiant</th>
                    <th>Classe</th>
                    <th>N° d'inscription</th>
                    <th>Envoyée le</th>
                    <th>Statut</th>
                    <th>
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((d) => (
                    <Fragment key={d.id}>
                      <tr>
                        <td>
                          <strong>{d.nomComplet}</strong>
                          <small>{d.email}</small>
                        </td>
                        <td>{classe(d)}</td>
                        <td>{d.numeroInscription}</td>
                        <td>{jourFr(d.envoyeLe)}</td>
                        <td>
                          <span className={`dem-chip ${STYLE_CHIP[d.statut]}`}>
                            {LIBELLE[d.statut]}
                          </span>
                        </td>
                        <td>
                          <div className="dem-actions">
                            <button
                              type="button"
                              className="dem-btn"
                              aria-expanded={detail === d.id}
                              onClick={() =>
                                setDetail(detail === d.id ? null : d.id)
                              }
                            >
                              {detail === d.id ? "Masquer" : "Détails"}
                            </button>
                            {d.statut === STATUT.ATTENTE && (
                              <>
                                <button
                                  type="button"
                                  className="dem-btn ok"
                                  onClick={() => valider(d)}
                                >
                                  Valider
                                </button>

                                <button
                                  type="button"
                                  className="dem-btn no"
                                  onClick={() => {
                                    setRefus(d);
                                    setMotif("");
                                    setErreur("");
                                  }}
                                >
                                  Refuser
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>

                      {detail === d.id && (
                        <tr className="dem-detail-row">
                          <td colSpan={6}>
                            <dl className="dem-grid">
                              <div>
                                <dt>Classe demandée</dt>
                                <dd>{classe(d)}</dd>
                              </div>
                              <div>
                                <dt>Année universitaire</dt>
                                <dd>{d.anneeUniversitaire}</dd>
                              </div>
                              <div>
                                <dt>Établissement</dt>
                                <dd>{d.etablissement}</dd>
                              </div>
                              <div>
                                <dt>N° d'inscription</dt>
                                <dd>{d.numeroInscription}</dd>
                              </div>
                              <div>
                                <dt>CIN</dt>
                                <dd>{d.cin}</dd>
                              </div>
                              <div>
                                <dt>Date de naissance</dt>
                                <dd>{naissanceFr(d.dateNaissance)}</dd>
                              </div>
                            </dl>
                            <p className="dem-muted">
                              Envoyée le {dateFr(d.envoyeLe)}
                            </p>
                            {d.statut === STATUT.REFUSE && (
                              <p className="dem-motif">
                                Motif du refus : {d.motif}
                              </p>
                            )}
                            {d.traiteLe && (
                              <p className="dem-muted">
                                Décision le {dateFr(d.traiteLe)}
                              </p>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {refus && (
        <div
          className="dem-modal-bg"
          role="dialog"
          aria-modal="true"
          aria-label="Refuser la demande"
          onMouseDown={(e) => e.target === e.currentTarget && setRefus(null)}
        >
          <div className="dem-modal">
            <h3>Refuser la demande de {refus.nomComplet}</h3>
            <p className="dem-muted">
              L'étudiant verra ce motif et pourra corriger puis renvoyer sa
              demande.
            </p>
            <textarea
              rows={4}
              autoFocus
              placeholder="Motif du refus (obligatoire)"
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
            />
            {erreur && (
              <p className="dem-err" role="alert">
                {erreur}
              </p>
            )}
            <div className="dem-actions end">
              <button
                type="button"
                className="dem-btn"
                onClick={() => setRefus(null)}
              >
                Annuler
              </button>
              <button
                type="button"
                className="dem-btn no"
                onClick={confirmerRefus}
                disabled={refusEnCours}
              >
                {refusEnCours ? "Traitement…" : "Confirmer le refus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
