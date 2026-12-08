import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import AdminHeader from "./EnTeteAdmin";
import { useAdminNotifications } from "./notificationsAdmin";
import {
  resetAdminPrefs,
  updateAdminPrefs,
  useAdminPrefs,
  useAdminTheme,
} from "./stockagePrefsAdmin";
import {
  changerMotDePasse,
  consulterProfil,
  deverrouillerDonneesPrivees,
  deverrouillerListeEnseignants,
  getJetonListeEnseignants,
  getJetonPrive,
  getNomAffiche,
  modifierMotDePasseListeEnseignants,
  modifierMotDePasseListeEtudiants,
  verrouillerDonneesPrivees,
  verrouillerListeEnseignants,
} from "../../clientEsb";
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERN,
} from "../../composants/politiqueMotDePasse";
import { formatLockCountdown } from "./sessionDeverrouillageListe";
import "./ParametresAdmin.css";

const LOCK_TARGETS = {
  etudiants: {
    id: "etudiants",
    label: "Étudiants",
    route: "/admin/demandes",
    spaceLabel: "l'espace Étudiants",
    getSession: getJetonPrive,
    unlock: deverrouillerDonneesPrivees,
    lock: verrouillerDonneesPrivees,
    updatePassword: modifierMotDePasseListeEtudiants,
    lockedMsg: "Liste des étudiants verrouillée sur cette session.",
    unlockedMsg: "Accès accordé pour 2 heures sur l'espace Étudiants.",
    updatedMsg: "Mot de passe d'accès à la liste des étudiants mis à jour.",
  },
  enseignants: {
    id: "enseignants",
    label: "Enseignants",
    route: "/admin/enseignants",
    spaceLabel: "l'espace Enseignants",
    getSession: getJetonListeEnseignants,
    unlock: deverrouillerListeEnseignants,
    lock: verrouillerListeEnseignants,
    updatePassword: modifierMotDePasseListeEnseignants,
    lockedMsg: "Liste des enseignants verrouillée sur cette session.",
    unlockedMsg: "Accès accordé pour 2 heures sur l'espace Enseignants.",
    updatedMsg: "Mot de passe d'accès à la liste des enseignants mis à jour.",
  },
};

const LANDING_OPTIONS = [
  { value: "/admin/dashboard", label: "Tableau de bord" },
  { value: "/admin/enseignants", label: "Enseignants" },
  { value: "/admin/matieres", label: "Matières" },
  { value: "/admin/demandes", label: "Étudiants" },
  { value: "/admin/validations", label: "Notes" },
];

const REFRESH_OPTIONS = [
  { value: 0, label: "Manuel" },
  { value: 60, label: "Toutes les 60 s" },
  { value: 300, label: "Toutes les 5 min" },
];

const DENSITY_OPTIONS = [
  { value: "comfortable", label: "Confort", desc: "Espacement standard." },
  { value: "compact", label: "Compact", desc: "Lignes plus denses." },
];

// Synchronizes aria-invalid, dynamic error references in aria-describedby,
// polite announcements, and the :user-invalid CSS fallback across a form.
function useAccessibleForm(formRef, announce) {
  const dirtyRef = useRef(new WeakSet());
  const announcedRef = useRef(new WeakSet());

  const syncControl = useCallback(
    (el, shouldAnnounce = false) => {
      if (!el?.matches?.("input, select, textarea")) return;
      const supportsUserInvalid =
        typeof CSS !== "undefined" &&
        CSS.supports("selector(:user-invalid)");
      const invalid = supportsUserInvalid
        ? el.matches(":user-invalid")
        : dirtyRef.current.has(el) && !el.validity.valid;

      if (!supportsUserInvalid && dirtyRef.current.has(el)) {
        el.classList.toggle("user-invalid-fallback", invalid);
      }

      const errorId = el.dataset.error;
      if (errorId) {
        const ids = (el.getAttribute("aria-describedby") || "")
          .split(/\s+/)
          .filter((id) => id && id !== errorId);
        if (invalid) ids.push(errorId);
        if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
        else el.removeAttribute("aria-describedby");
      }

      el.setAttribute("aria-invalid", invalid ? "true" : "false");

      if (invalid && shouldAnnounce && !announcedRef.current.has(el)) {
        announcedRef.current.add(el);
        const errNode = errorId ? document.getElementById(errorId) : null;
        if (errNode?.textContent) {
          announce(errNode.textContent.replace(/\s+/g, " ").trim());
        }
      } else if (!invalid) {
        announcedRef.current.delete(el);
      }
    },
    [announce],
  );

  const onBlur = useCallback(
    (e) => {
      dirtyRef.current.add(e.target);
      syncControl(e.target, true);
    },
    [syncControl],
  );

  const onInput = useCallback(
    (e) => {
      if (e.target.setCustomValidity) e.target.setCustomValidity("");
      if (e.target.getAttribute("aria-invalid") === "true" || dirtyRef.current.has(e.target)) {
        syncControl(e.target, false);
      }
    },
    [syncControl],
  );

  const validateAndFocus = useCallback(() => {
    const form = formRef.current;
    if (!form) return false;
    const controls = [...form.querySelectorAll("input, select, textarea")];
    controls.forEach((el) => {
      dirtyRef.current.add(el);
      announcedRef.current.add(el);
      syncControl(el, false);
    });
    const firstInvalid = controls.find((el) => !el.validity.valid);
    if (firstInvalid) {
      firstInvalid.focus();
      const errId = firstInvalid.dataset.error;
      const msg = errId ? document.getElementById(errId)?.textContent : "";
      if (msg) announce(msg.replace(/\s+/g, " ").trim());
      return false;
    }
    return true;
  }, [formRef, syncControl, announce]);

  const resetValidation = useCallback(() => {
    const form = formRef.current;
    if (!form) return;
    dirtyRef.current = new WeakSet();
    announcedRef.current = new WeakSet();
    form.querySelectorAll("input, select, textarea").forEach((el) => {
      el.classList.remove("user-invalid-fallback");
      el.setCustomValidity?.("");
      el.setAttribute("aria-invalid", "false");
      const errorId = el.dataset.error;
      if (errorId) {
        const ids = (el.getAttribute("aria-describedby") || "")
          .split(/\s+/)
          .filter((id) => id && id !== errorId);
        if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
        else el.removeAttribute("aria-describedby");
      }
    });
  }, [formRef]);

  return { onBlur, onInput, validateAndFocus, resetValidation };
}

function PasswordInput({
  id,
  name,
  label,
  hint,
  hintId,
  errorId,
  errorText,
  autoComplete,
  minLength,
  pattern,
  value,
  onChange,
  onBlur,
  inputRef,
  required = true,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="adm-set-field">
      <label htmlFor={id}>
        {label} {required && <span aria-hidden="true">*</span>}
      </label>
      {hint && (
        <span id={hintId} className="adm-set-hint">
          {hint}
        </span>
      )}
      <div className="adm-set-pwd-wrap">
        <input
          ref={inputRef}
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          minLength={minLength}
          pattern={pattern}
          required={required}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          aria-describedby={hintId || undefined}
          aria-invalid="false"
          data-error={errorId}
        />
        <button
          type="button"
          className="adm-set-pwd-toggle"
          aria-pressed={visible}
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? "Masquer" : "Afficher"}
        </button>
      </div>
      <div id={errorId} className="adm-set-err-inline">
        {errorText}
      </div>
    </div>
  );
}

export default function AdminParametres({ onLogout }) {
  const uid = useId().replace(/:/g, "");
  const { notifications, markAllRead, pushNotification } =
    useAdminNotifications();
  const { choice, systemScheme, setChoice } = useAdminTheme();
  const prefs = useAdminPrefs();

  const [politeMsg, setPoliteMsg] = useState("");
  const announceTimerRef = useRef(0);
  const announcePolite = useCallback((msg) => {
    clearTimeout(announceTimerRef.current);
    setPoliteMsg("");
    announceTimerRef.current = setTimeout(() => setPoliteMsg(msg), 60);
  }, []);

  useEffect(() => () => clearTimeout(announceTimerRef.current), []);

  /* ----- Profil administrateur ----- */
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState("");

  useEffect(() => {
    let off = false;
    consulterProfil()
      .then((p) => {
        if (!off) setProfile(p);
      })
      .catch((err) => {
        if (!off) setProfileError(err?.message || "Profil indisponible.");
      });
    return () => {
      off = true;
    };
  }, []);

  /* ----- Statut du verrouillage des listes protégées (étudiants & enseignants) ----- */
  const [lockTarget, setLockTarget] = useState("etudiants");
  const [lockSessions, setLockSessions] = useState(() => ({
    etudiants: getJetonPrive(),
    enseignants: getJetonListeEnseignants(),
  }));
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [quickUnlockPwd, setQuickUnlockPwd] = useState("");
  const [quickUnlockMsg, setQuickUnlockMsg] = useState("");
  const [quickUnlockErr, setQuickUnlockErr] = useState("");
  const [quickUnlocking, setQuickUnlocking] = useState(false);

  const activeLock = LOCK_TARGETS[lockTarget];
  const activeLockSession = lockSessions[lockTarget];

  useEffect(() => {
    const id = setInterval(() => {
      setLockSessions({
        etudiants: getJetonPrive(),
        enseignants: getJetonListeEnseignants(),
      });
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const handleLockNow = () => {
    activeLock.lock();
    setLockSessions((prev) => ({ ...prev, [activeLock.id]: null }));
    setQuickUnlockErr("");
    setQuickUnlockMsg(activeLock.lockedMsg);
    announcePolite(activeLock.lockedMsg);
  };

  const handleQuickUnlock = async (e) => {
    e.preventDefault();
    if (!quickUnlockPwd) {
      setQuickUnlockErr("Saisissez le mot de passe d'accès.");
      return;
    }
    setQuickUnlocking(true);
    setQuickUnlockErr("");
    setQuickUnlockMsg("");
    try {
      const session = await activeLock.unlock(quickUnlockPwd);
      setLockSessions((prev) => ({ ...prev, [activeLock.id]: session }));
      setNowMs(Date.now());
      setQuickUnlockPwd("");
      setQuickUnlockMsg(activeLock.unlockedMsg);
      announcePolite("Accès accordé pour 2 heures.");
    } catch (err) {
      setQuickUnlockErr(err?.message || "Déverrouillage refusé.");
    } finally {
      setQuickUnlocking(false);
    }
  };

  /* ----- Formulaire 1 : mot de passe admin ----- */
  const adminPwdFormRef = useRef(null);
  const newAdminPwdRef = useRef(null);
  const confirmAdminPwdRef = useRef(null);
  const adminPwdForm = useAccessibleForm(adminPwdFormRef, announcePolite);

  const [curAdminPwd, setCurAdminPwd] = useState("");
  const [newAdminPwd, setNewAdminPwd] = useState("");
  const [confirmAdminPwd, setConfirmAdminPwd] = useState("");
  const [adminPwdBusy, setAdminPwdBusy] = useState(false);
  const [adminPwdFeedback, setAdminPwdFeedback] = useState({
    type: "",
    text: "",
  });

  const handleAdminPwdSubmit = async (e) => {
    e.preventDefault();
    setAdminPwdFeedback({ type: "", text: "" });

    if (confirmAdminPwdRef.current) {
      confirmAdminPwdRef.current.setCustomValidity(
        confirmAdminPwd !== newAdminPwd
          ? "Les deux nouveaux mots de passe ne correspondent pas."
          : "",
      );
    }
    if (newAdminPwdRef.current && curAdminPwd && newAdminPwd === curAdminPwd) {
      newAdminPwdRef.current.setCustomValidity(
        "Le nouveau mot de passe doit être différent de l'ancien.",
      );
    }

    if (!adminPwdForm.validateAndFocus()) return;

    setAdminPwdBusy(true);
    try {
      const res = await changerMotDePasse(curAdminPwd, newAdminPwd);
      setCurAdminPwd("");
      setNewAdminPwd("");
      setConfirmAdminPwd("");
      adminPwdForm.resetValidation();
      setAdminPwdFeedback({
        type: "ok",
        text: res.message || "Mot de passe administrateur modifié.",
      });
      pushNotification(
        "Mot de passe mis à jour",
        "Le mot de passe de votre compte administrateur a été modifié.",
      );
      announcePolite("Mot de passe administrateur mis à jour.");
    } catch (err) {
      setAdminPwdFeedback({
        type: "err",
        text: err?.message || "Impossible de modifier le mot de passe.",
      });
    } finally {
      setAdminPwdBusy(false);
    }
  };

  /* ----- Formulaire 2 : mot de passe universel de la liste étudiants ----- */
  const listPwdFormRef = useRef(null);
  const confirmListPwdRef = useRef(null);
  const listPwdForm = useAccessibleForm(listPwdFormRef, announcePolite);

  const [curListPwd, setCurListPwd] = useState("");
  const [newListPwd, setNewListPwd] = useState("");
  const [confirmListPwd, setConfirmListPwd] = useState("");
  const [listPwdBusy, setListPwdBusy] = useState(false);
  const [listPwdFeedback, setListPwdFeedback] = useState({
    type: "",
    text: "",
  });

  const handleListPwdSubmit = async (e) => {
    e.preventDefault();
    setListPwdFeedback({ type: "", text: "" });

    if (confirmListPwdRef.current) {
      confirmListPwdRef.current.setCustomValidity(
        confirmListPwd !== newListPwd
          ? "La confirmation ne correspond pas au nouveau mot de passe d'accès."
          : "",
      );
    }

    if (!listPwdForm.validateAndFocus()) return;

    setListPwdBusy(true);
    try {
      const res = await activeLock.updatePassword(curListPwd, newListPwd);
      activeLock.lock();
      setLockSessions((prev) => ({ ...prev, [activeLock.id]: null }));
      setCurListPwd("");
      setNewListPwd("");
      setConfirmListPwd("");
      listPwdForm.resetValidation();
      setListPwdFeedback({
        type: "ok",
        text: res.message || activeLock.updatedMsg,
      });
      pushNotification(
        "Mot de passe d'accès modifié",
        activeLock.updatedMsg,
      );
      announcePolite(activeLock.updatedMsg);
    } catch (err) {
      setListPwdFeedback({
        type: "err",
        text: err?.message || "Modification refusée.",
      });
    } finally {
      setListPwdBusy(false);
    }
  };

  const themeOptions = useMemo(
    () => [
      {
        value: "system",
        title: "Système",
        desc: `Suit le réglage de l'appareil (actuellement ${systemScheme === "dark" ? "sombre" : "clair"}).`,
      },
      {
        value: "light",
        title: "Clair",
        desc: "Palette lavande lumineuse pour travailler en journée.",
      },
      {
        value: "dark",
        title: "Sombre",
        desc: "Contraste nocturne reposant pour les yeux.",
      },
    ],
    [systemScheme],
  );

  const unreadCount = notifications.filter((n) => !n.read).length;
  const lockMsLeft = activeLockSession
    ? Math.max(0, activeLockSession.expireMs - nowMs)
    : 0;

  return (
    <div className="adm-set">
      <AdminHeader onLogout={onLogout} />

      <main id="admin-main" tabIndex={-1} className="adm-set-main">
        <div className="adm-set-hero">
          <div>
            <h1 className="adm-set-title">
              Paramètres de l&apos;administration{" "}
              <span className="adm-set-chip">
                {profile?.nomUtilisateur || getNomAffiche() || "Admin"}
              </span>
            </h1>
            <p className="adm-set-sub">
              Configure l&apos;apparence, le verrouillage des listes étudiants et
              enseignants, la sécurité de ton compte et tes préférences de travail.
            </p>
          </div>
          <div className="adm-set-hero-links">
            <Link to="/admin/dashboard" className="adm-set-btn-secondary">
              ← Tableau de bord
            </Link>
            <Link to="/admin/profil" className="adm-set-btn-secondary">
              Mon profil
            </Link>
          </div>
        </div>

        <p className="visually-hidden" role="status" aria-live="polite">
          {politeMsg}
        </p>

        <div className="adm-set-grid">
          {/* Card 1: Apparence & Interface */}
          <section
            className="adm-set-card"
            aria-labelledby={`app-title-${uid}`}
          >
            <div className="adm-set-card-head">
              <div>
                <h2 id={`app-title-${uid}`}>Apparence et affichage</h2>
                <p className="adm-set-card-sub">
                  Adapte le thème et la densité de l&apos;espace administrateur.
                </p>
              </div>
            </div>

            <fieldset className="adm-set-fieldset">
              <legend>Thème de l&apos;espace administrateur</legend>
              <div className="adm-theme-grid">
                {themeOptions.map((opt) => (
                  <label
                    key={opt.value}
                    className={`adm-theme-opt${choice === opt.value ? " on" : ""}`}
                  >
                    <input
                      type="radio"
                      name="adm-theme-choice"
                      value={opt.value}
                      checked={choice === opt.value}
                      onChange={() => {
                        setChoice(opt.value);
                        announcePolite(`Thème défini sur ${opt.title}.`);
                      }}
                    />
                    <span
                      className={`adm-theme-swatch ${opt.value}`}
                      aria-hidden="true"
                    >
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="adm-theme-head">
                      <strong>{opt.title}</strong>
                      <span className="adm-theme-check" aria-hidden="true">
                        ✓
                      </span>
                    </span>
                    <span className="adm-theme-desc">{opt.desc}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="adm-set-split">
              <fieldset className="adm-set-fieldset">
                <legend>Densité des cartes et tableaux</legend>
                <div className="adm-density-row">
                  {DENSITY_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`adm-choice-pill${prefs.density === opt.value ? " on" : ""}`}
                    >
                      <input
                        type="radio"
                        name="adm-density"
                        value={opt.value}
                        checked={prefs.density === opt.value}
                        onChange={() => {
                          updateAdminPrefs({ density: opt.value });
                          announcePolite(`Densité définie sur ${opt.label}.`);
                        }}
                      />
                      <span>
                        <strong>{opt.label}</strong>
                        <small>{opt.desc}</small>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="adm-set-fieldset">
                <legend>Actualisation du tableau de bord</legend>
                <div className="adm-density-row">
                  {REFRESH_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`adm-choice-pill${prefs.dashboardAutoRefreshSec === opt.value ? " on" : ""}`}
                    >
                      <input
                        type="radio"
                        name="adm-refresh"
                        value={opt.value}
                        checked={prefs.dashboardAutoRefreshSec === opt.value}
                        onChange={() => {
                          updateAdminPrefs({
                            dashboardAutoRefreshSec: opt.value,
                          });
                          announcePolite(
                            `Actualisation du tableau de bord : ${opt.label}.`,
                          );
                        }}
                      />
                      <span>
                        <strong>{opt.label}</strong>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          </section>

          {/* Card 2: Préférences de navigation & workflow */}
          <section
            className="adm-set-card"
            aria-labelledby={`wkf-title-${uid}`}
          >
            <div className="adm-set-card-head">
              <div>
                <h2 id={`wkf-title-${uid}`}>Préférences de travail</h2>
                <p className="adm-set-card-sub">
                  Page d&apos;accueil, confirmations de validation et
                  notifications.
                </p>
              </div>
            </div>

            <div className="adm-set-stack">
              <div className="adm-set-field">
                <label htmlFor={`landing-${uid}`}>
                  Page d&apos;ouverture après connexion
                </label>
                <select
                  id={`landing-${uid}`}
                  name="defaultLanding"
                  value={prefs.defaultLanding}
                  onChange={(e) => {
                    updateAdminPrefs({ defaultLanding: e.target.value });
                    announcePolite("Page d'ouverture enregistrée.");
                  }}
                >
                  {LANDING_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="adm-set-check">
                <input
                  type="checkbox"
                  checked={prefs.confirmBeforeAction}
                  onChange={(e) =>
                    updateAdminPrefs({
                      confirmBeforeAction: e.target.checked,
                    })
                  }
                />
                <span>
                  <strong>Demander confirmation avant validation</strong>
                  <small>
                    Affiche une confirmation avant d&apos;approuver une demande
                    étudiante ou de publier un relevé de notes.
                  </small>
                </span>
              </label>

              <label className="adm-set-check">
                <input
                  type="checkbox"
                  checked={prefs.warnBeforeLockExpiry}
                  onChange={(e) =>
                    updateAdminPrefs({
                      warnBeforeLockExpiry: e.target.checked,
                    })
                  }
                />
                <span>
                  <strong>Alerter avant expiration des 2 heures</strong>
                  <small>
                    Signale les 60 dernières secondes avant le reverrouillage des
                    listes protégées.
                  </small>
                </span>
              </label>

              <div className="adm-set-actions-row">
                <button
                  type="button"
                  className="adm-set-btn-secondary"
                  disabled={unreadCount === 0}
                  onClick={() => {
                    markAllRead();
                    announcePolite("Toutes les notifications ont été marquées comme lues.");
                  }}
                >
                  Tout marquer comme lu ({unreadCount})
                </button>
                <button
                  type="button"
                  className="adm-set-btn-ghost"
                  onClick={() => {
                    resetAdminPrefs();
                    announcePolite("Préférences locales réinitialisées.");
                  }}
                >
                  Réinitialiser les préférences
                </button>
              </div>
            </div>
          </section>

          {/* Card 3: Confidentialité & sessions des listes protégées */}
          <section
            className="adm-set-card"
            aria-labelledby={`priv-title-${uid}`}
          >
            <div className="adm-set-card-head">
              <div>
                <h2 id={`priv-title-${uid}`}>
                  Confidentialité des listes ({activeLock.label})
                </h2>
                <p className="adm-set-card-sub">
                  Protège l&apos;annuaire sur <code>{activeLock.route}</code>{" "}
                  pendant 2 heures par déverrouillage.
                </p>
              </div>
              <span
                className={`adm-set-pill ${activeLockSession ? "ok" : "locked"}`}
              >
                {activeLockSession
                  ? `Déverrouillée · ${formatLockCountdown(lockMsLeft)}`
                  : "Verrouillée"}
              </span>
            </div>

            <fieldset className="adm-set-fieldset compact">
              <legend>Liste ciblée</legend>
              <div className="adm-density-row">
                {Object.values(LOCK_TARGETS).map((item) => {
                  const sess = lockSessions[item.id];
                  const left = sess ? Math.max(0, sess.expireMs - nowMs) : 0;
                  return (
                    <label
                      key={item.id}
                      className={`adm-choice-pill${lockTarget === item.id ? " on" : ""}`}
                    >
                      <input
                        type="radio"
                        name="admin-lock-target"
                        value={item.id}
                        checked={lockTarget === item.id}
                        onChange={() => {
                          setLockTarget(item.id);
                          setQuickUnlockPwd("");
                          setQuickUnlockMsg("");
                          setQuickUnlockErr("");
                          setListPwdFeedback({ type: "", text: "" });
                          listPwdForm.resetValidation();
                        }}
                      />
                      <span>
                        {item.label} (
                        {sess ? formatLockCountdown(left) : "verrouillée"})
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="adm-set-lock-box">
              {activeLockSession ? (
                <div className="adm-set-lock-row">
                  <p>
                    Session de consultation active (expire automatiquement dans{" "}
                    <strong>{formatLockCountdown(lockMsLeft)}</strong>).
                  </p>
                  <button
                    type="button"
                    className="adm-set-btn-secondary"
                    onClick={handleLockNow}
                  >
                    Verrouiller maintenant
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleQuickUnlock}
                  className="adm-set-quick-unlock"
                  aria-label={`Déverrouiller rapidement la liste des ${activeLock.label.toLowerCase()}`}
                >
                  <div className="adm-set-field inline">
                    <label htmlFor={`quick-unlock-${uid}`}>
                      Déverrouiller ({activeLock.label}) pour 2 h
                    </label>
                    <div className="adm-set-inline-row">
                      <input
                        id={`quick-unlock-${uid}`}
                        name="quickUnlockPwd"
                        type="password"
                        autoComplete="off"
                        placeholder="Mot de passe d'accès"
                        value={quickUnlockPwd}
                        onChange={(e) => {
                          setQuickUnlockPwd(e.target.value);
                          setQuickUnlockErr("");
                        }}
                      />
                      <button
                        type="submit"
                        className="adm-set-btn-primary"
                        disabled={quickUnlocking}
                      >
                        {quickUnlocking ? "Vérification…" : "Déverrouiller"}
                      </button>
                    </div>
                  </div>
                </form>
              )}
              {quickUnlockMsg && (
                <p className="adm-set-banner ok" role="status">
                  {quickUnlockMsg}
                </p>
              )}
              {quickUnlockErr && (
                <p className="adm-set-banner err" role="alert">
                  {quickUnlockErr}
                </p>
              )}
            </div>

            <form
              ref={listPwdFormRef}
              method="POST"
              noValidate
              aria-labelledby={`list-pwd-heading-${uid}`}
              onSubmit={handleListPwdSubmit}
              onBlur={listPwdForm.onBlur}
              onInput={listPwdForm.onInput}
              className="adm-set-form"
            >
              <h3 id={`list-pwd-heading-${uid}`}>
                Modifier le mot de passe ({activeLock.label})
              </h3>

              <PasswordInput
                id={`cur-list-${uid}`}
                name="curListPwd"
                label="Mot de passe d'accès actuel"
                hint="Requis pour autoriser la modification sur le service d'authentification."
                hintId={`cur-list-hint-${uid}`}
                errorId={`cur-list-err-${uid}`}
                errorText="Saisissez le mot de passe d'accès actuel."
                autoComplete="off"
                value={curListPwd}
                onChange={(e) => setCurListPwd(e.target.value)}
              />

              <PasswordInput
                id={`new-list-${uid}`}
                name="newListPwd"
                label="Nouveau mot de passe d'accès"
                hint="Minimum 8 caractères, dont 1 majuscule, 1 chiffre et 1 symbole."
                hintId={`new-list-hint-${uid}`}
                errorId={`new-list-err-${uid}`}
                errorText="Minimum 8 caractères, dont 1 majuscule, 1 chiffre et 1 symbole."
                autoComplete="new-password"
                minLength={PASSWORD_MIN_LENGTH}
                pattern={PASSWORD_PATTERN}
                value={newListPwd}
                onChange={(e) => {
                  confirmListPwdRef.current?.setCustomValidity("");
                  setNewListPwd(e.target.value);
                }}
              />

              <PasswordInput
                id={`cfm-list-${uid}`}
                name="confirmListPwd"
                label="Confirmer le nouveau mot de passe d'accès"
                hint="Doit correspondre exactement au champ précédent."
                hintId={`cfm-list-hint-${uid}`}
                errorId={`cfm-list-err-${uid}`}
                errorText="Les deux saisies doivent être identiques."
                autoComplete="new-password"
                minLength={PASSWORD_MIN_LENGTH}
                inputRef={confirmListPwdRef}
                value={confirmListPwd}
                onChange={(e) => setConfirmListPwd(e.target.value)}
              />

              {listPwdFeedback.text && (
                <p
                  className={`adm-set-banner ${listPwdFeedback.type}`}
                  role={listPwdFeedback.type === "err" ? "alert" : "status"}
                >
                  {listPwdFeedback.text}
                </p>
              )}

              <button
                type="submit"
                className="adm-set-btn-primary"
                disabled={listPwdBusy}
              >
                {listPwdBusy
                  ? "Enregistrement…"
                  : "Enregistrer le mot de passe d'accès"}
              </button>
            </form>
          </section>

          {/* Card 4: Sécurité du compte administrateur */}
          <section
            className="adm-set-card"
            aria-labelledby={`sec-title-${uid}`}
          >
            <div className="adm-set-card-head">
              <div>
                <h2 id={`sec-title-${uid}`}>Sécurité du compte admin</h2>
                <p className="adm-set-card-sub">
                  Connecté en tant que{" "}
                  <strong>{profile?.email || getNomAffiche() || "admin"}</strong>
                  .
                </p>
              </div>
              <span className="adm-set-pill indigo">Rôle admin</span>
            </div>

            {profileError && (
              <p className="adm-set-banner err" role="alert">
                {profileError}
              </p>
            )}

            <form
              ref={adminPwdFormRef}
              method="POST"
              noValidate
              aria-labelledby={`adm-pwd-heading-${uid}`}
              onSubmit={handleAdminPwdSubmit}
              onBlur={adminPwdForm.onBlur}
              onInput={adminPwdForm.onInput}
              className="adm-set-form"
            >
              <h3 id={`adm-pwd-heading-${uid}`}>
                Changer le mot de passe administrateur
              </h3>

              <PasswordInput
                id={`cur-adm-${uid}`}
                name="curAdminPwd"
                label="Mot de passe actuel"
                hint="Votre mot de passe de connexion actuel."
                hintId={`cur-adm-hint-${uid}`}
                errorId={`cur-adm-err-${uid}`}
                errorText="Saisissez votre mot de passe actuel."
                autoComplete="current-password"
                value={curAdminPwd}
                onChange={(e) => setCurAdminPwd(e.target.value)}
              />

              <PasswordInput
                id={`new-adm-${uid}`}
                name="newAdminPwd"
                label="Nouveau mot de passe"
                hint="8 caractères minimum, dont 1 majuscule, 1 chiffre et 1 symbole, différent de l'ancien."
                hintId={`new-adm-hint-${uid}`}
                errorId={`new-adm-err-${uid}`}
                errorText="Minimum 8 caractères, 1 majuscule, 1 chiffre et 1 symbole, différent du mot de passe actuel."
                autoComplete="new-password"
                minLength={PASSWORD_MIN_LENGTH}
                pattern={PASSWORD_PATTERN}
                inputRef={newAdminPwdRef}
                value={newAdminPwd}
                onChange={(e) => {
                  confirmAdminPwdRef.current?.setCustomValidity("");
                  setNewAdminPwd(e.target.value);
                }}
              />

              <PasswordInput
                id={`cfm-adm-${uid}`}
                name="confirmAdminPwd"
                label="Confirmer le nouveau mot de passe"
                hint="Ressaisissez le nouveau mot de passe."
                hintId={`cfm-adm-hint-${uid}`}
                errorId={`cfm-adm-err-${uid}`}
                errorText="La confirmation ne correspond pas au nouveau mot de passe."
                autoComplete="new-password"
                minLength={PASSWORD_MIN_LENGTH}
                inputRef={confirmAdminPwdRef}
                value={confirmAdminPwd}
                onChange={(e) => setConfirmAdminPwd(e.target.value)}
              />

              {adminPwdFeedback.text && (
                <p
                  className={`adm-set-banner ${adminPwdFeedback.type}`}
                  role={adminPwdFeedback.type === "err" ? "alert" : "status"}
                >
                  {adminPwdFeedback.text}
                </p>
              )}

              <button
                type="submit"
                className="adm-set-btn-primary"
                disabled={adminPwdBusy}
              >
                {adminPwdBusy
                  ? "Mise à jour…"
                  : "Mettre à jour mon mot de passe"}
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
