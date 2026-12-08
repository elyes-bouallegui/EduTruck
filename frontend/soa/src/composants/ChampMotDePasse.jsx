import { forwardRef, useId, useImperativeHandle, useRef, useState } from "react";
import FieldShell from "./CadreChamp";
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERN,
  PASSWORD_RULES,
  validatePasswordStrength,
} from "./politiqueMotDePasse";
import "./ChampMotDePasse.css";

const COLORS = ["#dc2626", "#f59e0b", "#84cc16", "#16a34a"];

function strength(v) {
  let n = 0;
  if (v.length >= PASSWORD_MIN_LENGTH) n++;
  if (/[A-Z]/.test(v) && /[a-z]/.test(v)) n++;
  if (/\d/.test(v)) n++;
  if (/[^A-Za-z0-9\s]/.test(v)) n++;
  return n;
}

/**
 * Champ "Mot de passe" : afficher/masquer + jauge de force + validation.
 * Utilisé par l'inscription, la connexion et la réinitialisation.
 * Props : id, showMeter, minLength, matchValue, requireComplexity, placeholder, autoComplete
 * Ref -> { validate() }
 */
const PasswordField = forwardRef(function PasswordField(
  {
    value,
    onChange,
    label = "Mot de passe",
    id = "motDePasse",
    showMeter = true,
    minLength = PASSWORD_MIN_LENGTH,
    matchValue,
    requireComplexity,
    placeholder,
    autoComplete = "new-password",
  },
  ref,
) {
  const uid = useId().replace(/:/g, "");
  const rulesId = `pwd-rules-${uid}`;
  const errorId = `pwd-err-${uid}`;
  const enforceComplexity =
    requireComplexity ??
    (showMeter && matchValue === undefined && minLength >= PASSWORD_MIN_LENGTH);
  const resolvedPlaceholder =
    placeholder ??
    (enforceComplexity
      ? "8+ car., 1 majuscule, 1 chiffre, 1 symbole"
      : "8 caractères minimum");

  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const boxRef = useRef(null);
  const dirtyRef = useRef(false);

  const shake = () => {
    boxRef.current?.animate(
      [
        { transform: "translateX(-6px)" },
        { transform: "translateX(6px)" },
        { transform: "none" },
      ],
      { duration: 240 },
    );
  };

  const computeError = (candidate = value) => {
    if (!candidate) return "Mot de passe requis.";
    if (enforceComplexity) return validatePasswordStrength(candidate);
    if (candidate.length < minLength) {
      return `Minimum ${minLength} caractères.`;
    }
    if (matchValue !== undefined && candidate !== matchValue) {
      return "Les mots de passe ne correspondent pas.";
    }
    return "";
  };

  const validate = ({ animate = true } = {}) => {
    dirtyRef.current = true;
    const e = computeError(value);
    setError(e);
    if (e && animate) shake();
    return e;
  };

  useImperativeHandle(ref, () => ({ validate: () => validate({ animate: true }) }));

  const n = strength(value);
  const describedBy = [
    enforceComplexity ? rulesId : "",
    error ? errorId : "",
  ]
    .filter(Boolean)
    .join(" ");

  const rulesHint = enforceComplexity ? (
    <ul id={rulesId} className="pwd-rules">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(value);
        return (
          <li key={rule.id} className={met ? "met" : undefined}>
            <span aria-hidden="true">{met ? "✓" : "•"}</span> {rule.label}
          </li>
        );
      })}
    </ul>
  ) : null;

  return (
    <>
      <FieldShell
        ref={boxRef}
        id={id}
        label={label}
        required
        hint={rulesHint}
        error={error}
        errorId={errorId}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          minLength={minLength}
          pattern={enforceComplexity ? PASSWORD_PATTERN : undefined}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => {
            const nextVal = e.target.value;
            dirtyRef.current = true;
            if (error) {
              setError(computeError(nextVal));
            }
            onChange(nextVal);
          }}
          onBlur={() => {
            if (dirtyRef.current || error) {
              validate({ animate: false });
            }
          }}
          placeholder={resolvedPlaceholder}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          aria-pressed={show}
          aria-label={
            show ? "Masquer le mot de passe" : "Afficher le mot de passe"
          }
          onClick={() => setShow((s) => !s)}
        >
          {show ? "Masquer" : "Afficher"}
        </button>
      </FieldShell>

      {showMeter && (
        <div className="pwd-meter">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              style={{ background: i < n ? COLORS[n - 1] : undefined }}
            />
          ))}
        </div>
      )}
    </>
  );
});

export default PasswordField;
