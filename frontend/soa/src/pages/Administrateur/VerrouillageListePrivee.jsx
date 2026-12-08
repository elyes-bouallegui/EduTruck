import { useId } from "react";
import { formatLockCountdown } from "./sessionDeverrouillageListe";
import "./VerrouillageListePrivee.css";

export function ListLockToolbar({ isUnlocked, msRemaining, onUnlock, onLock }) {
  return (
    <div className="lpl-bar">
      {isUnlocked ? (
        <>
          <span
            className="lpl-pill unlocked"
            role="status"
            aria-live="off"
          >
            🔓 Accès actif · {formatLockCountdown(msRemaining)}
          </span>
          <button
            type="button"
            className="lpl-btn-danger"
            onClick={onLock}
          >
            Verrouiller maintenant
          </button>
        </>
      ) : (
        <>
          <span className="lpl-pill locked">🔒 Liste masquée</span>
          <button
            type="button"
            className="lpl-btn-primary"
            onClick={onUnlock}
          >
            Déverrouiller la liste (2 h)
          </button>
        </>
      )}
    </div>
  );
}

export function ListLockedBox({ title, subtitle, onUnlock }) {
  return (
    <div className="lpl-locked-box">
      <svg
        width="36"
        height="36"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="4" y="11" width="16" height="10" rx="2.5" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        <circle cx="12" cy="16" r="1.2" />
      </svg>
      <p className="lpl-locked-title">{title}</p>
      <p className="lpl-locked-sub">{subtitle}</p>
      <button
        type="button"
        className="lpl-btn-primary"
        onClick={onUnlock}
      >
        Déverrouiller la liste (2 h)
      </button>
    </div>
  );
}

export function ListUnlockDialog({
  title,
  lead,
  helpText = "Après 2 heures, la liste sera à nouveau masquée.",
  dialogRef,
  pwdInputRef,
  password,
  onPasswordChange,
  showPwd,
  onToggleShowPwd,
  pwdError,
  unlocking,
  onSubmit,
  onClose,
}) {
  const uid = useId().replace(/:/g, "");
  const modalTitleId = `lpl-title-${uid}`;
  const pwdId = `lpl-pwd-${uid}`;
  const pwdHelpId = `lpl-help-${uid}`;
  const pwdErrId = `lpl-err-${uid}`;

  return (
    <dialog
      ref={dialogRef}
      className="lpl-dialog"
      aria-labelledby={modalTitleId}
      closedby="any"
      onClose={onClose}
    >
      <h1 id={modalTitleId}>{title}</h1>
      <p className="lpl-dialog-lead">{lead}</p>

      <form method="post" onSubmit={onSubmit} noValidate>
        <div className="lpl-field">
          <label htmlFor={pwdId}>
            Mot de passe d&apos;accès <span aria-hidden="true">*</span>
          </label>
          <div className="lpl-pwd-wrap">
            <input
              ref={pwdInputRef}
              id={pwdId}
              name="motDePasse"
              type={showPwd ? "text" : "password"}
              autoComplete="current-password"
              required
              autoFocus
              value={password}
              aria-invalid={Boolean(pwdError)}
              aria-describedby={
                pwdError ? `${pwdHelpId} ${pwdErrId}` : pwdHelpId
              }
              onChange={(e) => onPasswordChange(e.target.value)}
            />
            <button
              type="button"
              className="lpl-pwd-toggle"
              aria-pressed={showPwd}
              aria-label={
                showPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"
              }
              onClick={onToggleShowPwd}
            >
              {showPwd ? "Masquer" : "Afficher"}
            </button>
          </div>
          <p id={pwdHelpId} className="lpl-field-help">
            {helpText}
          </p>
          {pwdError && (
            <p
              id={pwdErrId}
              className="lpl-err"
              role="status"
              aria-live="polite"
            >
              {pwdError}
            </p>
          )}
        </div>

        <div className="lpl-dialog-actions">
          <button
            type="button"
            className="lpl-btn-secondary"
            onClick={() => dialogRef.current?.close()}
          >
            Annuler
          </button>
          <button
            type="submit"
            className="lpl-btn-primary"
            disabled={unlocking}
          >
            {unlocking ? "Vérification…" : "Déverrouiller (2 h)"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
