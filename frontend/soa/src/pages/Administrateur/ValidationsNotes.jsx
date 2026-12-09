import { useMemo, useState } from "react";
import {
  useSoumissionsAvecEtat,
  validerGroupeSoumission,
  refuserGroupeSoumission,
  STATUT,
} from "../Enseignant/utils/soumissions";
import { genererPdfNotes } from "../Enseignant/utils/pdfNotes";
import AdminHeader from "./EnTeteAdmin";
import { useAdminNotifications } from "./notificationsAdmin";
import { useAdminPrefs } from "./stockagePrefsAdmin";
import "./ValidationsNotes.css";

const TABS = [
  [STATUT.ATTENTE, "En attente"],
  [STATUT.VALIDE, "Validées"],
  [STATUT.REFUSE, "Refusées"],
];
const fmt = (v) => (v == null ? "—" : (Math.round(v * 100) / 100).toString().replace(".", ","));
const dateFr = (iso) =>
  iso
    ? new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";

// Génère un PDF de relevé localement à partir des lignes (notes sur 20).
// Le backend ne stocke pas de PDF : on le reconstitue à la volée.
function pdfDuReleve(s) {
  return genererPdfNotes({
    classe: s.classe,
    matiere: s.matiere,
    coef: s.coef,
    types: s.types,
    lignes: s.lignes,
    enseignant: s.enseignant,
  });
}

async function ouvrirPdf(s) {
  const { dataUri } = pdfDuReleve(s);
  const blob = await (await fetch(dataUri)).blob();
  window.open(URL.createObjectURL(blob), "_blank");
}

export default function ValidationsNotes({ onLogout }) {
  const { liste, loading, error, reload } = useSoumissionsAvecEtat();
  const { pushNotification } = useAdminNotifications();
  const prefs = useAdminPrefs();
  const [tab, setTab] = useState(STATUT.ATTENTE);
  const [ouvert, setOuvert] = useState(null);
  const [refus, setRefus] = useState(null); // soumission en cours de refus
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const compte = (st) => liste.filter((s) => s.statut === st).length;
  const visibles = useMemo(
    () => liste.filter((s) => s.statut === tab).sort((a, b) => (b.envoyeLe || "").localeCompare(a.envoyeLe || "")),
    [liste, tab],
  );

  const valider = async (s) => {
    if (busy) return;
    if (
      prefs.confirmBeforeAction &&
      !window.confirm(
        `Valider le relevé ${s.classe} · ${s.matiere} ?\nLes bulletins seront publiés pour chaque étudiant.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setErreur("");
    setInfo("");
    try {
      const r = await validerGroupeSoumission(s);
      pushNotification("Relevé validé", `${s.classe} · ${s.matiere} validé et publié.`);
      setInfo(`Relevé ${s.classe} · ${s.matiere} validé : ${r.validated} évaluation(s) publiée(s).`);
      await reload();
    } catch (e) {
      setErreur(e.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmerRefus = async () => {
    if (busy) return;
    if (motif.trim().length < 5) { setErreur("Indiquez un motif (5 caractères minimum)."); return; }
    setBusy(true);
    setErreur("");
    try {
      const r = await refuserGroupeSoumission(refus, motif.trim());
      pushNotification("Relevé refusé", `${refus.classe} · ${refus.matiere} refusé.`);
      setInfo(`Relevé ${refus.classe} · ${refus.matiere} refusé. ${r.refused} évaluation(s) refusée(s). L'enseignant en est informé.`);
      setRefus(null); setMotif(""); setErreur("");
      await reload();
    } catch (e) {
      setErreur(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="val-page">
      <AdminHeader onLogout={onLogout} />

      <main id="admin-main" tabIndex={-1}>
        <div className="val-top">
          <h1>Validation des notes</h1>
        </div>

      <div className="val-tabs" role="tablist">
        {TABS.map(([st, nom]) => (
          <button key={st} role="tab" aria-selected={tab === st}
                  className={`val-tab ${tab === st ? "on" : ""}`} onClick={() => setTab(st)}>
            {nom} <span>{compte(st)}</span>
          </button>
        ))}
      </div>

      {loading && <p className="val-empty" role="status">Chargement des soumissions depuis le serveur…</p>}
      {error && <p className="val-empty" role="alert">Erreur : {error}</p>}
      {info && !loading && <p className="val-info" role="status">{info}</p>}
      {!loading && !error && visibles.length === 0 && <p className="val-empty">Aucun relevé dans cette catégorie.</p>}

      <div className="val-list">
        {visibles.map((s) => {
          const moys = s.lignes.map((l) => l.moy).filter((m) => m != null);
          const moyClasse = moys.length ? moys.reduce((a, b) => a + b, 0) / moys.length : null;
          return (
            <article key={s.id} className="val-card">
              <div className="val-head">
                <div>
                  <h2>{s.classe} · {s.matiere}</h2>
                  <p className="val-muted">
                    Enseignant : {s.enseignant || "—"} · envoyé le {dateFr(s.envoyeLe)} · coef. {s.coef}
                  </p>
                </div>
                <span className={`val-chip ${s.statut}`}>
                  {s.statut === STATUT.ATTENTE ? "En attente" : s.statut === STATUT.VALIDE ? "Validé" : "Refusé"}
                </span>
              </div>

              <p className="val-muted">
                {s.lignes.length} étudiants · moyenne de la classe : <b>{fmt(moyClasse)}</b> / 20
              </p>
              {s.statut === STATUT.REFUSE && s.motif && <p className="val-motif">Motif du refus : {s.motif}</p>}
              {s.traiteLe && <p className="val-muted">Décision le {dateFr(s.traiteLe)}</p>}

              <div className="val-actions">
                <button type="button" className="val-btn" onClick={() => ouvrirPdf(s)}>Voir le PDF</button>
                <button type="button" className="val-btn" onClick={() => setOuvert(ouvert === s.id ? null : s.id)}>
                  {ouvert === s.id ? "Masquer les notes" : "Voir les notes"}
                </button>
                {s.statut === STATUT.ATTENTE && (
                  <>
                    <button type="button" className="val-btn ok" disabled={busy} onClick={() => valider(s)}>Valider</button>
                    <button type="button" className="val-btn no" disabled={busy} onClick={() => { setRefus(s); setMotif(""); setErreur(""); }}>Refuser</button>
                  </>
                )}
              </div>

              {ouvert === s.id && (
                <div className="val-table-wrap">
                  <table className="val-table">
                    <thead>
                      <tr><th>Étudiant</th>{s.types.map((t) => <th key={t}>{t}</th>)}<th>Moyenne</th></tr>
                    </thead>
                    <tbody>
                      {s.lignes.map((l) => (
                        <tr key={l.etudiantId || l.nom}>
                          <td>{l.nom}</td>
                          {s.types.map((t) => <td key={t}>{fmt(l.notes[t])}</td>)}
                          <td><b>{fmt(l.moy)}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          );
        })}
      </div>
      </main>

      {refus && (
        <div className="val-modal-bg" role="dialog" aria-modal="true" aria-label="Refuser le relevé"
             onMouseDown={(e) => e.target === e.currentTarget && setRefus(null)}>
          <div className="val-modal">
            <h3>Refuser {refus.classe} · {refus.matiere}</h3>
            <p className="val-muted">L'enseignant verra ce motif et pourra corriger puis renvoyer son relevé.</p>
            <textarea rows={4} autoFocus placeholder="Motif du refus (obligatoire)"
                      value={motif} onChange={(e) => setMotif(e.target.value)} />
            {erreur && <p className="val-err" role="alert">{erreur}</p>}
            <div className="val-actions end">
              <button type="button" className="val-btn" disabled={busy} onClick={() => setRefus(null)}>Annuler</button>
              <button type="button" className="val-btn no" disabled={busy} onClick={confirmerRefus}>Confirmer le refus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
