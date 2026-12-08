import { useCallback, useEffect, useId, useRef, useState } from "react";
import { changerMotDePasse } from "../clientEsb";
import { PASSWORD_MIN_LENGTH, PASSWORD_PATTERN } from "./politiqueMotDePasse";
import "./FormulaireChangementMotDePasse.css";

function PasswordControl({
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
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="cpw-field">
      <label htmlFor={id}>
        {label} <span aria-hidden="true">*</span>
      </label>
      {hint && (
        <span id={hintId} className="cpw-hint">
          {hint}
        </span>
      )}
      <div className="cpw-pwd-wrap">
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
          required
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          aria-describedby={hintId || undefined}
          aria-invalid="false"
          data-error={errorId}
        />
        <button
          type="button"
          className="cpw-pwd-toggle"
          aria-pressed={visible}
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? "Masquer" : "Afficher"}
        </button>
      </div>
      <div id={errorId} className="cpw-err-inline">
        {errorText}
      </div>
    </div>
  );
}

/**
 * Shared accessible password-change form backed by authentication-service SOAP changerMotDePasse.
 */
export default function ChangePasswordForm({
  heading = "Changer mon mot de passe",
  onSuccess,
}) {
  const uid = useId().replace(/:/g, "");
  const formRef = useRef(null);
  const newRef = useRef(null);
  const confirmRef = useRef(null);
  const dirtyRef = useRef(new WeakSet());
  const announcedRef = useRef(new WeakSet());
  const announceTimerRef = useRef(0);

  const [curPwd, setCurPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [busy, setBusy] = useState(false);
  const [politeMsg, setPoliteMsg] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const announce = useCallback((msg) => {
    clearTimeout(announceTimerRef.current);
    setPoliteMsg("");
    announceTimerRef.current = setTimeout(() => setPoliteMsg(msg), 60);
  }, []);

  useEffect(() => () => clearTimeout(announceTimerRef.current), []);

  const syncControl = useCallback(
    (el, shouldAnnounce = false) => {
      if (!el?.matches?.("input")) return;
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
        const msg = errorId ? document.getElementById(errorId)?.textContent : "";
        if (msg) announce(msg.replace(/\s+/g, " ").trim());
      } else if (!invalid) {
        announcedRef.current.delete(el);
      }
    },
    [announce],
  );

  const handleBlur = (e) => {
    dirtyRef.current.add(e.target);
    syncControl(e.target, true);
  };

  const handleInput = (e) => {
    if (e.target.setCustomValidity) e.target.setCustomValidity("");
    if (
      e.target.getAttribute("aria-invalid") === "true" ||
      dirtyRef.current.has(e.target)
    ) {
      syncControl(e.target, false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });

    if (confirmRef.current) {
      confirmRef.current.setCustomValidity(
        confirmPwd !== newPwd
          ? "La confirmation ne correspond pas au nouveau mot de passe."
          : "",
      );
    }
    if (newRef.current && curPwd && newPwd === curPwd) {
      newRef.current.setCustomValidity(
        "Le nouveau mot de passe doit être différent de l'actuel.",
      );
    }

    const form = formRef.current;
    const controls = form ? [...form.querySelectorAll("input")] : [];
    controls.forEach((el) => {
      dirtyRef.current.add(el);
      announcedRef.current.add(el);
      syncControl(el, false);
    });

    const firstInvalid = controls.find((el) => !el.validity.valid);
    if (firstInvalid) {
      firstInvalid.focus();
      const msg = firstInvalid.dataset.error
        ? document.getElementById(firstInvalid.dataset.error)?.textContent
        : "";
      if (msg) announce(msg.replace(/\s+/g, " ").trim());
      return;
    }

    setBusy(true);
    try {
      const res = await changerMotDePasse(curPwd, newPwd);
      setCurPwd("");
      setNewPwd("");
      setConfirmPwd("");
      dirtyRef.current = new WeakSet();
      announcedRef.current = new WeakSet();
      controls.forEach((el) => {
        el.classList.remove("user-invalid-fallback");
        el.setCustomValidity?.("");
        el.setAttribute("aria-invalid", "false");
        const hintOnly = el.getAttribute("aria-describedby")
          ?.split(/\s+/)
          .filter((id) => id && id !== el.dataset.error)
          .join(" ");
        if (hintOnly) el.setAttribute("aria-describedby", hintOnly);
        else el.removeAttribute("aria-describedby");
      });
      setFeedback({
        type: "ok",
        text: res.message || "Mot de passe mis à jour.",
      });
      announce("Mot de passe mis à jour.");
      onSuccess?.(res);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err?.message || "Impossible de modifier le mot de passe.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      ref={formRef}
      method="POST"
      noValidate
      aria-labelledby={`cpw-title-${uid}`}
      onSubmit={handleSubmit}
      onBlur={handleBlur}
      onInput={handleInput}
      className="cpw-form"
    >
      <h3 id={`cpw-title-${uid}`}>{heading}</h3>

      <p className="visually-hidden" role="status" aria-live="polite">
        {politeMsg}
      </p>

      <PasswordControl
        id={`cpw-cur-${uid}`}
        name="currentPassword"
        label="Mot de passe actuel"
        hint="Votre mot de passe actuel de connexion."
        hintId={`cpw-cur-h-${uid}`}
        errorId={`cpw-cur-e-${uid}`}
        errorText="Saisissez votre mot de passe actuel."
        autoComplete="current-password"
        value={curPwd}
        onChange={(e) => {
          newRef.current?.setCustomValidity("");
          setCurPwd(e.target.value);
        }}
      />

      <PasswordControl
        id={`cpw-new-${uid}`}
        name="newPassword"
        label="Nouveau mot de passe"
        hint="Minimum 8 caractères, dont 1 majuscule, 1 chiffre et 1 symbole, différent du mot de passe actuel."
        hintId={`cpw-new-h-${uid}`}
        errorId={`cpw-new-e-${uid}`}
        errorText="Minimum 8 caractères, 1 majuscule, 1 chiffre et 1 symbole, différent du mot de passe actuel."
        autoComplete="new-password"
        minLength={PASSWORD_MIN_LENGTH}
        pattern={PASSWORD_PATTERN}
        inputRef={newRef}
        value={newPwd}
        onChange={(e) => {
          confirmRef.current?.setCustomValidity("");
          setNewPwd(e.target.value);
        }}
      />

      <PasswordControl
        id={`cpw-cfm-${uid}`}
        name="confirmPassword"
        label="Confirmer le nouveau mot de passe"
        hint="Ressaisissez le nouveau mot de passe."
        hintId={`cpw-cfm-h-${uid}`}
        errorId={`cpw-cfm-e-${uid}`}
        errorText="La confirmation ne correspond pas au nouveau mot de passe."
        autoComplete="new-password"
        minLength={PASSWORD_MIN_LENGTH}
        inputRef={confirmRef}
        value={confirmPwd}
        onChange={(e) => setConfirmPwd(e.target.value)}
      />

      {feedback.text && (
        <p
          className={`cpw-banner ${feedback.type}`}
          role={feedback.type === "err" ? "alert" : "status"}
        >
          {feedback.text}
        </p>
      )}

      <button type="submit" className="cpw-submit" disabled={busy}>
        {busy ? "Mise à jour…" : "Mettre à jour mon mot de passe"}
      </button>
    </form>
  );
}
