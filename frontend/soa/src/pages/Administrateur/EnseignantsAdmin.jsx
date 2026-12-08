import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import "./EnseignantsAdmin.css";
import FieldShell from "../../composants/CadreChamp";
import EmailField from "../../composants/ChampEmail";
import { FILIERES } from "../../composants/donnees";
import { Search, Users } from "../../composants/icones";
import {
  deverrouillerListeEnseignants,
  getJetonListeEnseignants,
  verrouillerListeEnseignants,
} from "../../clientEsb";
import AdminHeader from "./EnTeteAdmin";
import { useAdminNotifications } from "./notificationsAdmin";
import {
  ListLockedBox,
  ListLockToolbar,
  ListUnlockDialog,
} from "./VerrouillageListePrivee";
import {
  formatLockCountdown,
  useListUnlockSession,
} from "./sessionDeverrouillageListe";

// Contrainte côté interface sur l'email professionnel (ex: "issatks.tn"). Vide = pas de contrainte.
// Le serveur peut aussi l'imposer avec la variable TEACHER_EMAIL_DOMAIN.
const PRO_EMAIL_DOMAIN = "";

const Icon = ({ children }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);

const status = (t) =>
  !t.actif
    ? { label: "Désactivé", cls: "off" }
    : t.doitChangerMotDePasse
      ? { label: "Mot de passe temporaire", cls: "tmp" }
      : { label: "Actif", cls: "on" };

/**
 * Espace admin : création des comptes enseignants (email professionnel + mot de passe temporaire).
 * Props :
 *   api : { listerUtilisateurs, creerUtilisateur, reinitialiserMotDePasseUtilisateur, modifierActivation,
 *           definirSpecialites }  (voir esbClient.js et matiereClient.js)
 *   nomAffiche, onLogout
 */
export default function AdminTeachers({
  api,
  onLogout,
}) {
  const uid = useId().replace(/:/g, "");
  const listTitleId = `teachers-list-title-${uid}`;
  const { pushNotification } = useAdminNotifications();
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(() =>
    Boolean(getJetonListeEnseignants()),
  );
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  const handleLocked = useCallback(() => {
    setTeachers([]);
    setLoading(false);
    setError("");
  }, []);

  const handleUnlocked = useCallback(() => {
    setLoading(true);
  }, []);

  const lockState = useListUnlockSession({
    getSession: getJetonListeEnseignants,
    unlock: deverrouillerListeEnseignants,
    lock: verrouillerListeEnseignants,
    unlockedMessage: "Liste des enseignants déverrouillée pour 2 heures.",
    lockedMessage: "La liste des enseignants a été verrouillée.",
    expiredMessage:
      "La session de consultation (2 heures) a expiré. Saisissez à nouveau votre mot de passe pour voir la liste des enseignants.",
    onUnlocked: handleUnlocked,
    onLocked: handleLocked,
  });

  const [form, setForm] = useState({
    prenom: "",
    nom: "",
    email: "",
    departement: "",
    envoyerEmail: false,
    specialites: [],
  });
  const [errors, setErrors] = useState({});
  const [creating, setCreating] = useState(false);
  const [reveal, setReveal] = useState(null); // identifiants à communiquer (affichés une seule fois)
  const [copied, setCopied] = useState("");
  const emailRef = useRef(null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const toggleSpec = (sp) =>
    setForm((f) => ({
      ...f,
      specialites: f.specialites.includes(sp)
        ? f.specialites.filter((x) => x !== sp)
        : [...f.specialites, sp],
    }));

  const load = useCallback(async () => {
    try {
      setTeachers(await api.listerUtilisateurs());
      setError("");
    } catch (err) {
      setError(err?.message || "Impossible de charger les enseignants.");
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    if (
      !lockState.unlockSession ||
      Date.now() >= lockState.unlockSession.expireMs
    ) {
      return undefined;
    }

    let cancelled = false;
    (async () => {
      try {
        const list = await api.listerUtilisateurs();
        if (cancelled) return;
        setTeachers(list);
        setError("");
      } catch (err) {
        if (cancelled) return;
        setError(err?.message || "Impossible de charger les enseignants.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [api, lockState.unlockSession]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return teachers.filter(
      (t) =>
        !s ||
        `${t.nomAffiche} ${t.email} ${t.departement || ""}`
          .toLowerCase()
          .includes(s),
    );
  }, [teachers, q]);

  const showReveal = (title, r, requested, spec = null) =>
    setReveal({
      title,
      email: r.email,
      motDePasse: r.motDePasseTemporaire,
      emailed: String(r.emailEnvoye) === "true",
      requested,
      spec, // { ok, text } ou null
    });

  // Enregistre les spécialités du compte qui vient d'être créé (matiere-service).
  // L'id vient de la réponse de creerUtilisateur, sinon on retrouve le compte par son email.
  const saveSpecialites = async (r, email, specialites) => {
    try {
      let id = r.idUtilisateur;
      if (!id) {
        const wanted = String(r.email || email)
          .trim()
          .toLowerCase();
        const all = await api.listerUtilisateurs();
        id = all.find(
          (u) => String(u.email).toLowerCase() === wanted,
        )?.idUtilisateur;
      }
      if (!id) throw new Error("Identifiant du compte introuvable.");
      await api.definirSpecialites({
        enseignantId: Number(id),
        specialites,
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, text: err?.message || "Erreur inconnue." };
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.prenom.trim().length < 2) errs.prenom = "Prénom requis.";
    if (form.nom.trim().length < 2) errs.nom = "Nom requis.";
    const emailErr = emailRef.current.validate();
    const mail = form.email.trim().toLowerCase();
    if (
      !emailErr &&
      PRO_EMAIL_DOMAIN &&
      !mail.endsWith("@" + PRO_EMAIL_DOMAIN)
    ) {
      errs.global = `L'email professionnel doit se terminer par @${PRO_EMAIL_DOMAIN}`;
    }
    setErrors(errs);
    if (emailErr || Object.keys(errs).length) return;

    setCreating(true);
    try {
      const email = form.email.trim();
      const r = await api.creerUtilisateur({
        prenom: form.prenom,
        nom: form.nom,
        email,
        departement: form.departement,
        envoyerEmail: form.envoyerEmail,
      });

      // Compte créé : on enregistre ensuite les spécialités choisies (étape optionnelle)
      const spec =
        form.specialites.length && api.definirSpecialites
          ? await saveSpecialites(r, email, form.specialites)
          : null;

      showReveal(
        `Compte créé pour ${r.nomAffiche}`,
        r,
        form.envoyerEmail,
        spec,
      );
      pushNotification(
        "Enseignant créé",
        `Le compte de ${r.nomAffiche} (${r.email}) a été créé.`,
      );
      setForm({
        prenom: "",
        nom: "",
        email: "",
        departement: "",
        envoyerEmail: form.envoyerEmail,
        specialites: [],
      });
      if (lockState.isUnlocked) {
        await load();
      }
    } catch (err) {
      setErrors({ global: err?.message || "Création impossible." });
    } finally {
      setCreating(false);
    }
  };

  const reset = async (t) => {
    if (
      !window.confirm(
        `Générer un nouveau mot de passe temporaire pour ${t.nomAffiche} ?\nL'ancien ne fonctionnera plus.`,
      )
    )
      return;
    try {
      const r = await api.reinitialiserMotDePasseUtilisateur(
        t.idUtilisateur,
        form.envoyerEmail,
      );
      showReveal(
        `Nouveau mot de passe pour ${t.nomAffiche}`,
        r,
        form.envoyerEmail,
      );
      pushNotification(
        "Mot de passe réinitialisé",
        `Un mot de passe temporaire a été généré pour ${t.nomAffiche}.`,
      );
      if (lockState.isUnlocked) {
        await load();
      }
    } catch (err) {
      setError(err?.message || "Action impossible.");
    }
  };

  const toggle = async (t) => {
    const msg = t.actif
      ? `Désactiver le compte de ${t.nomAffiche} ?`
      : `Réactiver le compte de ${t.nomAffiche} ?`;
    if (!window.confirm(msg)) return;
    try {
      await api.modifierActivation(t.idUtilisateur, !t.actif);
      pushNotification(
        t.actif ? "Compte désactivé" : "Compte réactivé",
        `Le compte de ${t.nomAffiche} a été ${t.actif ? "désactivé" : "réactivé"}.`,
      );
      if (lockState.isUnlocked) {
        await load();
      }
    } catch (err) {
      setError(err?.message || "Action impossible.");
    }
  };

  const copy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* presse-papier indisponible */
    }
    setCopied(key);
    setTimeout(() => setCopied(""), 1500);
  };

  return (
    <div className="adm">
      <AdminHeader onLogout={onLogout} />

      <main id="admin-main" tabIndex={-1} className="adm-shell">
        <section className="adm-intro">
          <h1 className="adm-title">
            Gère tes enseignants,{" "}
            <span className="adm-chip">
              {lockState.isUnlocked
                ? `${teachers.length} enseignant${teachers.length > 1 ? "s" : ""}`
                : "liste verrouillée"}
            </span>
            .
          </h1>
          <p className="adm-sub">
            Crée les comptes enseignants, réinitialise leurs mots de passe et
            gère leur statut.
          </p>
        </section>

        <div className="adm-main">
          {/* ---------- Création ---------- */}
          <section className="adm-card">
            <div className="adm-card-heading">
              <span className="adm-heading-icon orange">
                <Users size={24} />
              </span>
              <div>
                <h2>Créer un compte enseignant</h2>
                <p className="adm-card-sub">
                  Un email professionnel et un mot de passe temporaire sont
                  générés.
                </p>
              </div>
            </div>

          <form onSubmit={submit} noValidate>
            <div className="adm-row2">
              <FieldShell
                id="prenom"
                label="Prénom"
                required
                error={errors.prenom}
              >
                <Icon>
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
                </Icon>
                <input
                  id="prenom"
                  value={form.prenom}
                  onChange={set("prenom")}
                  placeholder="Ali"
                  autoComplete="off"
                />
              </FieldShell>
              <FieldShell id="nom" label="Nom" required error={errors.nom}>
                <Icon>
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
                </Icon>
                <input
                  id="nom"
                  value={form.nom}
                  onChange={set("nom")}
                  placeholder="Ben Salah"
                  autoComplete="off"
                />
              </FieldShell>
            </div>

            <EmailField
              ref={emailRef}
              label="Email professionnel"
              value={form.email}
              onChange={(v) => setForm((f) => ({ ...f, email: v }))}
            />

            <FieldShell
              id="departement"
              label={
                <>
                  Département <small>(optionnel)</small>
                </>
              }
            >
              <Icon>
                <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />
              </Icon>
              <input
                id="departement"
                value={form.departement}
                onChange={set("departement")}
                placeholder="Informatique"
                autoComplete="off"
              />
            </FieldShell>

            <details className="adm-spec">
              <summary>
                Spécialités{" "}
                <small>
                  (optionnel
                  {form.specialites.length
                    ? ` · ${form.specialites.length} choisie${form.specialites.length > 1 ? "s" : ""}`
                    : ""}
                  )
                </small>
              </summary>
              <p className="adm-spec-hint">
                Elles déterminent les matières qui pourront être assignées à
                l'enseignant.
              </p>
              {FILIERES.map((f) => (
                <div className="adm-spec-group" key={f.id}>
                  <b>
                    {f.short} · {f.nom}
                  </b>
                  {f.specialites.map((sp) => (
                    <label className="adm-check" key={sp}>
                      <input
                        type="checkbox"
                        checked={form.specialites.includes(sp)}
                        onChange={() => toggleSpec(sp)}
                      />
                      {sp}
                    </label>
                  ))}
                </div>
              ))}
            </details>

            <label className="adm-check">
              <input
                type="checkbox"
                checked={form.envoyerEmail}
                onChange={(e) =>
                  setForm((f) => ({ ...f, envoyerEmail: e.target.checked }))
                }
              />
              Envoyer aussi les identifiants par email à l'enseignant
            </label>

            {errors.global && <div className="adm-error">{errors.global}</div>}

            <button type="submit" className="adm-btn" disabled={creating}>
              {creating ? "Création…" : "Créer le compte"}
            </button>
          </form>

          {reveal && (
            <div className="adm-reveal" role="status">
              <strong>{reveal.title}</strong>
              <p>
                Communique ces identifiants à l'enseignant.{" "}
                <b>Le mot de passe ne sera plus affiché.</b>
              </p>
              <dl>
                <dt>Email professionnel</dt>
                <dd>
                  <code>{reveal.email}</code>
                  <button
                    type="button"
                    onClick={() => copy("email", reveal.email)}
                  >
                    {copied === "email" ? "Copié ✓" : "Copier"}
                  </button>
                </dd>
                <dt>Mot de passe temporaire</dt>
                <dd>
                  <code>{reveal.motDePasse}</code>
                  <button
                    type="button"
                    onClick={() => copy("pwd", reveal.motDePasse)}
                  >
                    {copied === "pwd" ? "Copié ✓" : "Copier"}
                  </button>
                </dd>
              </dl>
              {reveal.requested && (
                <p className={reveal.emailed ? "adm-ok" : "adm-warn"}>
                  {reveal.emailed
                    ? "✔ Email envoyé à l'enseignant."
                    : "⚠ L'email n'a pas pu être envoyé : transmets les identifiants toi-même."}
                </p>
              )}
              {reveal.spec && (
                <p className={reveal.spec.ok ? "adm-ok" : "adm-warn"}>
                  {reveal.spec.ok
                    ? "✔ Spécialités enregistrées."
                    : `⚠ Compte créé, mais les spécialités n'ont pas été enregistrées (${reveal.spec.text}). Définis-les depuis la page Matières.`}
                </p>
              )}
              <p className="adm-hint">
                À la première connexion, l'enseignant devra choisir son propre
                mot de passe.
              </p>
              <button
                type="button"
                className="adm-btn ghost"
                onClick={() => setReveal(null)}
              >
                J'ai noté, fermer
              </button>
            </div>
          )}
        </section>

        {/* ---------- Liste ---------- */}
        <section className="adm-card" aria-labelledby={listTitleId}>
          <div className="adm-listhead">
            <div className="adm-listtitle">
              <h2 id={listTitleId}>
                Enseignants{" "}
                <span className="adm-count">
                  {lockState.isUnlocked ? shown.length : "🔒"}
                </span>
              </h2>
            </div>

            <ListLockToolbar
              isUnlocked={lockState.isUnlocked}
              msRemaining={lockState.msRemaining}
              onUnlock={lockState.openUnlockDialog}
              onLock={lockState.lockNow}
            />
          </div>

          {lockState.expiringSoon && (
            <p className="lpl-notice" role="status">
              Attention : la session de consultation expire dans{" "}
              <strong>{formatLockCountdown(lockState.msRemaining)}</strong>.
            </p>
          )}

          {lockState.notice && (
            <p className="lpl-notice" role="status">
              {lockState.notice}
            </p>
          )}

          {!lockState.isUnlocked ? (
            <ListLockedBox
              title="La liste des enseignants est masquée"
              subtitle={
                <>
                  Saisissez le mot de passe d&apos;accès pour consulter la liste
                  des enseignants pendant <strong>2 heures</strong>.
                </>
              }
              onUnlock={lockState.openUnlockDialog}
            />
          ) : (
            <>
              <search className="adm-toolbar">
                <label className="adm-search">
                  <Search />
                  <input
                    type="search"
                    aria-label="Rechercher un enseignant"
                    placeholder="Rechercher…"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                </label>
              </search>

              {error && <div className="adm-error">{error}</div>}

              {loading ? (
                <p className="adm-empty">Chargement…</p>
              ) : shown.length === 0 ? (
                <p className="adm-empty">
                  {teachers.length
                    ? "Aucun résultat."
                    : "Aucun enseignant pour le moment. Crée le premier compte."}
                </p>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby={listTitleId}
                  className="adm-table"
                >
                  <table>
                    <caption className="visually-hidden">
                      Liste des comptes enseignants
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Enseignant</th>
                        <th scope="col">Département</th>
                        <th scope="col">Statut</th>
                        <th scope="col">Créé le</th>
                        <th scope="col">
                          <span className="visually-hidden">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((t) => {
                        const s = status(t);
                        return (
                          <tr key={t.idUtilisateur}>
                            <th scope="row">
                              <b>{t.nomAffiche}</b>
                              <br />
                              <span className="adm-mail">{t.email}</span>
                            </th>
                            <td>{t.departement || "—"}</td>
                            <td>
                              <span className={"adm-badge " + s.cls}>
                                {s.label}
                              </span>
                            </td>
                            <td>
                              {new Date(
                                Number(t.dateCreation),
                              ).toLocaleDateString("fr-FR")}
                            </td>
                            <td className="adm-actions">
                              <button type="button" onClick={() => reset(t)}>
                                Nouveau mot de passe
                              </button>
                              <button
                                type="button"
                                className={t.actif ? "danger" : ""}
                                onClick={() => toggle(t)}
                              >
                                {t.actif ? "Désactiver" : "Réactiver"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          <ListUnlockDialog
            title="Déverrouiller la liste enseignants"
            lead={
              <>
                Entrez le mot de passe d&apos;accès pour afficher la liste des
                enseignants pendant <strong>2 heures</strong>.
              </>
            }
            dialogRef={lockState.dialogRef}
            pwdInputRef={lockState.pwdInputRef}
            password={lockState.password}
            onPasswordChange={(val) => {
              lockState.setPassword(val);
              if (lockState.pwdError) lockState.setPwdError("");
            }}
            showPwd={lockState.showPwd}
            onToggleShowPwd={() => lockState.setShowPwd((v) => !v)}
            pwdError={lockState.pwdError}
            unlocking={lockState.unlocking}
            onSubmit={lockState.handleUnlockSubmit}
            onClose={lockState.handleDialogClose}
          />
        </section>
        </div>
      </main>
    </div>
  );
}
