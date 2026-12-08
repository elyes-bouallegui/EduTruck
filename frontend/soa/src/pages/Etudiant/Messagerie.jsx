// src/pages/Etudiant/Messagerie.jsx : messagerie étudiant ⇄ enseignants (route /etudiant/messages)
import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../../composants/icones";
import EtudiantLayout from "./MiseEnPageEtudiant";
import "./Messagerie.css";
import {
  chargerConversations, envoyerMessage, marquerLu, recevoirReponseAuto, DEMO_REPONSE_AUTO,
  formatHeure, libelleJour, nonLus, SUGGESTIONS,
} from "./utils/donneesMessagerie";
import {
  lireEdits, viderConversation, retirerMessage, modifierMessage, appliquerEdits,
} from "./utils/modificationsMessagerie";

const MAX = 1000;
const ecranLarge = () => typeof window !== "undefined" && window.matchMedia("(min-width: 901px)").matches;

/* petites icônes locales (aucune dépendance) */
const Svg = ({ children, size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const IEdit = () => <Svg><path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></Svg>;
const ITrash = ({ size }) => <Svg size={size}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></Svg>;

export default function Messagerie({ displayName, onLogout }) {
  const [brut, setBrut] = useState(null);          // conversations telles que renvoyées par messagerieData
  const [edits, setEdits] = useState(lireEdits);   // suppressions / modifications de l'étudiant
  const [selId, setSelId] = useState(null);
  const [vue, setVue] = useState("liste"); // mobile : "liste" ou "fil"
  const [q, setQ] = useState("");
  const [texte, setTexte] = useState("");
  const [matiere, setMatiere] = useState("");
  const [ecrit, setEcrit] = useState(null); // id de l'enseignant qui « écrit… »
  const [edition, setEdition] = useState(null); // { id, texte } : message en cours de modification
  const [confirm, setConfirm] = useState(null); // { type: "conv" } | { type: "msg", id }

  const filRef = useRef(null);
  const saisieRef = useRef(null);
  const minuteurs = useRef([]);

  const convs = useMemo(() => (brut ? appliquerEdits(brut, edits) : null), [brut, edits]);

  // chargement + sélection par défaut (écran large seulement)
  useEffect(() => {
    let actif = true;
    const timers = minuteurs.current;
    chargerConversations().then((c) => {
      if (!actif) return;
      setBrut(c);
      const vues = appliquerEdits(c, lireEdits());
      if (ecranLarge()) {
        const premiere = vues.find((x) => nonLus(x) > 0) || vues[0];
        if (premiere) setSelId(premiere.enseignant.id);
      }
    });
    return () => {
      actif = false;
      timers.forEach(clearTimeout);
    };
  }, []);

  const courante = convs?.find((c) => c.enseignant.id === selId) || null;

  // ouvrir une conversation = marquer ses messages comme lus
  useEffect(() => {
    if (courante && nonLus(courante) > 0 && (vue === "fil" || ecranLarge())) {
      marquerLu(courante.enseignant.id).then(setBrut);
    }
  }, [courante, vue]);

  // défiler en bas à chaque nouveau message
  useEffect(() => {
    if (filRef.current) filRef.current.scrollTop = filRef.current.scrollHeight;
  }, [courante?.messages.length, selId, ecrit]);

  // Échap ferme la fenêtre de confirmation
  useEffect(() => {
    if (!confirm) return;
    const esc = (e) => e.key === "Escape" && setConfirm(null);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [confirm]);

  const liste = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (convs || []).filter(
      (c) => !s || c.enseignant.nom.toLowerCase().includes(s) || c.enseignant.matieres.some((m) => m.toLowerCase().includes(s))
    );
  }, [convs, q]);

  if (!convs) {
    return (
      <EtudiantLayout active="messages" displayName={displayName} onLogout={onLogout}>
        <p className="pg-loading">Chargement de ta messagerie…</p>
      </EtudiantLayout>
    );
  }

  const totalNonLus = convs.reduce((a, c) => a + nonLus(c), 0);

  const ouvrir = (id) => {
    setSelId(id);
    setMatiere("");
    setTexte("");
    setEdition(null);
    setVue("fil");
  };

  const envoyer = async () => {
    const t = texte.trim();
    if (!t || !courante) return;
    const id = courante.enseignant.id;
    const m = matiere;
    setTexte("");
    setBrut(await envoyerMessage(id, { texte: t, matiere: m }));

    if (DEMO_REPONSE_AUTO) {
      setEcrit(id);
      minuteurs.current.push(
        setTimeout(async () => {
          setBrut(await recevoirReponseAuto(id, m));
          setEcrit(null);
        }, 1400)
      );
    }
  };

  const onKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      envoyer();
    }
  };

  const suggerer = (s) => {
    setTexte(s.texte(matiere));
    saisieRef.current?.focus();
  };

  /* ----- modifier un de mes messages ----- */
  const enregistrerEdition = () => {
    if (!edition || !courante) return;
    const t = edition.texte.trim();
    if (!t) return;
    const original = courante.messages.find((m) => m.id === edition.id);
    if (original && t !== original.texte) {
      setEdits(modifierMessage(edits, courante.enseignant.id, edition.id, t));
    }
    setEdition(null);
  };

  const onKeyEdition = (e) => {
    if (e.key === "Escape") setEdition(null);
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      enregistrerEdition();
    }
  };

  /* ----- supprimer un message ou toute la conversation ----- */
  const confirmer = () => {
    if (!confirm || !courante) return;
    const id = courante.enseignant.id;
    if (confirm.type === "conv") {
      setEdits(viderConversation(edits, id));
      setEdition(null);
    } else {
      setEdits(retirerMessage(edits, id, confirm.id));
      if (edition?.id === confirm.id) setEdition(null);
    }
    setConfirm(null);
  };

  let jourPrecedent = "";

  return (
    <EtudiantLayout active="messages" displayName={displayName} onLogout={onLogout}>
      <div className="pg-head">
        <div className="pg-title">
          <h1>Messagerie</h1>
          <p>Contacte les enseignants qui te donnent cours.</p>
        </div>
      </div>

      <div className={"msg-layout" + (vue === "fil" ? " show-fil" : "")}>
        {/* ---------- LISTE DES ENSEIGNANTS ---------- */}
        <aside className="msg-list" aria-label="Conversations">
          <div className="msg-list-head">
            <h2>Mes enseignants</h2>
            {totalNonLus > 0 && <span className="msg-badge">{totalNonLus} nouveau{totalNonLus > 1 ? "x" : ""}</span>}
          </div>

          <label className="msg-search">
            <Icon name="search" size={15} />
            <input
              type="search"
              placeholder="Rechercher un enseignant ou une matière…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Rechercher un enseignant"
            />
          </label>

          <div className="msg-convs">
            {liste.map((c) => {
              const dernier = c.messages[c.messages.length - 1];
              const n = nonLus(c);
              return (
                <button
                  key={c.enseignant.id}
                  type="button"
                  className={"msg-conv" + (c.enseignant.id === selId ? " on" : "") + (n ? " unread" : "")}
                  onClick={() => ouvrir(c.enseignant.id)}
                >
                  <span className="msg-av" style={{ background: c.enseignant.couleur }}>{c.enseignant.initiales}</span>
                  <span className="msg-conv-body">
                    <span className="msg-conv-top">
                      <b>{c.enseignant.nom}</b>
                      {dernier && <time>{libelleJour(dernier.date) === "Aujourd'hui" ? formatHeure(dernier.date) : libelleJour(dernier.date)}</time>}
                    </span>
                    <small className="msg-conv-subj">{c.enseignant.matieres.join(" · ")}</small>
                    <span className="msg-conv-last">
                      {dernier ? (dernier.de === "etudiant" ? "Toi : " : "") + dernier.texte : <em>Démarrer la conversation</em>}
                    </span>
                  </span>
                  {n > 0 && <span className="msg-unread">{n}</span>}
                </button>
              );
            })}
            {liste.length === 0 && <p className="msg-none">Aucun enseignant trouvé.</p>}
          </div>
        </aside>

        {/* ---------- FIL DE DISCUSSION ---------- */}
        <section className="msg-main" aria-label="Discussion">
          {!courante ? (
            <div className="msg-empty">
              <Icon name="megaphone" size={34} />
              <h3>Choisis un enseignant</h3>
              <p>Sélectionne un enseignant dans la liste pour lui écrire.</p>
            </div>
          ) : (
            <>
              <header className="msg-main-head">
                <button type="button" className="msg-back" onClick={() => setVue("liste")} aria-label="Retour à la liste">←</button>
                <span className="msg-av" style={{ background: courante.enseignant.couleur }}>{courante.enseignant.initiales}</span>
                <div className="msg-main-id">
                  <b>{courante.enseignant.nom}</b>
                  <small>Enseignant · {courante.enseignant.matieres.join(", ")}</small>
                  <a className="msg-mail" href={`mailto:${courante.enseignant.email}`}>{courante.enseignant.email}</a>
                </div>
                <div className="msg-head-actions">
                  <button
                    type="button"
                    className="msg-trash"
                    onClick={() => setConfirm({ type: "conv" })}
                    disabled={courante.messages.length === 0}
                    title="Supprimer la conversation"
                    aria-label="Supprimer la conversation"
                  >
                    <ITrash />
                    <span className="lbl"></span>
                  </button>
                </div>
              </header>

              <div className="msg-thread" ref={filRef}>
                {courante.messages.length === 0 && (
                  <div className="msg-start">
                    <b>Écris à {courante.enseignant.nom}</b>
                    <p>Pose ta question sur le cours, demande un rendez-vous ou une explication sur ta note.</p>
                  </div>
                )}

                {courante.messages.map((m) => {
                  const jour = libelleJour(m.date);
                  const separateur = jour !== jourPrecedent;
                  jourPrecedent = jour;
                  const moi = m.de === "etudiant";
                  const enEdition = edition?.id === m.id;
                  return (
                    <div key={m.id} className="msg-item">
                      {separateur && <div className="msg-day"><span>{jour}</span></div>}
                      <div className={"msg-b " + (moi ? "me" : "them")}>
                        {m.matiere && <span className="msg-tag">{m.matiere}</span>}

                        {enEdition ? (
                          <div className="msg-edit">
                            <textarea
                              autoFocus
                              rows={2}
                              maxLength={MAX}
                              value={edition.texte}
                              onChange={(e) => setEdition({ ...edition, texte: e.target.value })}
                              onKeyDown={onKeyEdition}
                              aria-label="Modifier ton message"
                            />
                            <div className="msg-edit-actions">
                              <button type="button" className="no" onClick={() => setEdition(null)}>Annuler</button>
                              <button type="button" className="ok" onClick={enregistrerEdition} disabled={!edition.texte.trim()}>Enregistrer</button>
                            </div>
                          </div>
                        ) : (
                          <p>{m.texte}</p>
                        )}

                        <small>
                          {formatHeure(m.date)}
                          {m.modifie && " · modifié"}
                          {m.auto && " · réponse automatique (démo)"}
                        </small>

                        {!enEdition && (
                          <div className="msg-actions">
                            {moi && !m.auto && (
                              <button type="button" title="Modifier" aria-label="Modifier ce message"
                                onClick={() => setEdition({ id: m.id, texte: m.texte })}>
                                <IEdit />
                              </button>
                            )}
                            <button type="button" className="del" title="Supprimer" aria-label="Supprimer ce message"
                              onClick={() => setConfirm({ type: "msg", id: m.id })}>
                              <ITrash />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {ecrit === courante.enseignant.id && (
                  <div className="msg-b them msg-typing" aria-live="polite">
                    <i /><i /><i />
                  </div>
                )}
              </div>

              <div className="msg-composer">
                <div className="msg-chips">
                  {SUGGESTIONS.map((s) => (
                    <button key={s.label} type="button" onClick={() => suggerer(s)}>{s.label}</button>
                  ))}
                </div>

                <div className="msg-compose-row">
                  <select value={matiere} onChange={(e) => setMatiere(e.target.value)} aria-label="Matière concernée">
                    <option value="">Général</option>
                    {courante.enseignant.matieres.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>

                  <textarea
                    ref={saisieRef}
                    rows={2}
                    maxLength={MAX}
                    placeholder={`Écrire à ${courante.enseignant.nom}…`}
                    value={texte}
                    onChange={(e) => setTexte(e.target.value)}
                    onKeyDown={onKey}
                    aria-label="Ton message"
                  />

                  <button type="button" className="msg-send" onClick={envoyer} disabled={!texte.trim()} aria-label="Envoyer">
                    <Icon name="arrow" size={20} />
                  </button>
                </div>

                <div className="msg-hint">
                  <span>Entrée pour envoyer · Maj + Entrée pour un retour à la ligne</span>
                  {texte.length > MAX * 0.8 && <span>{texte.length} / {MAX}</span>}
                </div>
              </div>
            </>
          )}
        </section>

        {/* ---------- INFOS ENSEIGNANT ---------- */}
        <aside className="msg-info" aria-label="Informations sur l'enseignant">
          {courante && (
            <>
              <span className="msg-av big" style={{ background: courante.enseignant.couleur }}>{courante.enseignant.initiales}</span>
              <h3>{courante.enseignant.nom}</h3>
              <p className="msg-role">Enseignant</p>

              <dl>
                <dt>Matières enseignées</dt>
                <dd className="msg-subjects">
                  {courante.enseignant.matieres.map((m) => <span key={m}>{m}</span>)}
                </dd>
                <dt>Email professionnel</dt>
                <dd><a href={`mailto:${courante.enseignant.email}`}>{courante.enseignant.email}</a></dd>
                <dt>Disponibilité</dt>
                <dd>{courante.enseignant.disponibilite}</dd>
              </dl>
            </>
          )}
        </aside>
      </div>

      {/* ---------- CONFIRMATION DE SUPPRESSION ---------- */}
      {confirm && courante && (
        <div className="msg-modal-bg" onClick={() => setConfirm(null)}>
          <div className="msg-modal" role="dialog" aria-modal="true" aria-labelledby="msg-modal-titre"
            onClick={(e) => e.stopPropagation()}>
            <h3 id="msg-modal-titre">
              {confirm.type === "conv" ? "Supprimer la conversation ?" : "Supprimer ce message ?"}
            </h3>
            <p>
              {confirm.type === "conv"
                ? `Tous les messages échangés avec ${courante.enseignant.nom} seront supprimés de ta messagerie. Il reste dans ta liste et tu pourras lui écrire à nouveau.`
                : "Ce message sera retiré de ta messagerie. Cette action est irréversible."}
            </p>
            <div className="msg-modal-actions">
              <button type="button" className="cancel" autoFocus onClick={() => setConfirm(null)}>Annuler</button>
              <button type="button" className="danger" onClick={confirmer}>Supprimer</button>
            </div>
          </div>
        </div>
      )}
    </EtudiantLayout>
  );
}