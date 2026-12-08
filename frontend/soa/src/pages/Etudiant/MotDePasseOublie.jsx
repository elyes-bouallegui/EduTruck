import { useEffect, useRef, useState } from "react";
import "./Inscription.css";
import "./Connexion.css";
import AuthLayout from "../../composants/MiseEnPageAuth";
import EmailField from "../../composants/ChampEmail";

/**
 * Page « Mot de passe oublié » : l'utilisateur saisit son email.
 * onSubmit(email) : fonction async (ex: forgotPassword de esbClient.js)
 */
export default function ForgotPassword({ onSubmit }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0); // délai avant de pouvoir renvoyer
  const emailRef = useRef(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async () => {
    if (emailRef.current && emailRef.current.validate()) return;
    setLoading(true);
    setError("");
    try {
      if (onSubmit) await onSubmit(email.trim());
      setSent(true);
      setCooldown(60);
    } catch (err) {
      setError(err?.message || "Une erreur est survenue. Réessaie.");
    } finally {
      setLoading(false);
    }
  };

  const onKey = (e) => {
    if (e.key === "Enter" && e.target.tagName === "INPUT" && !sent) {
      e.preventDefault();
      send();
    }
  };

  return (
    <AuthLayout
      heading={
        <>
          Mot de passe
          <br />
          <em>oublié</em> ?
        </>
      }
      lead="Pas de panique : entre ton email et on t'envoie un lien pour en choisir un nouveau."
      card={{
        nomUtilisateur: email.split("@")[0],
        email,
        telephone: "On s'occupe de tout",
      }}
      onKeyDown={onKey}
    >
      {!sent ? (
        <>
          <h2 className="reg-title">Mot de passe oublié</h2>
          <p className="reg-sub">
            Entre l'email de ton compte pour recevoir le lien
          </p>

          <EmailField ref={emailRef} value={email} onChange={setEmail} />

          <div className="fld-err reg-server">{error}</div>

          <div className="reg-row">
            <button
              type="button"
              className="reg-btn"
              onClick={send}
              disabled={loading}
            >
              {loading ? "Envoi…" : "Envoyer le lien"}
            </button>
          </div>
        </>
      ) : (
        <div className="reg-ok">
          <div className="reg-ok-em">📬</div>
          <h2 className="reg-title">Vérifie ta boîte mail</h2>
          <p className="reg-sub">
            Si un compte existe avec <b>{email.trim()}</b>, tu vas recevoir un
            email avec un lien valable 30 minutes. Pense à regarder tes spams.
          </p>
          <div className="fld-err reg-server">{error}</div>
          <div className="reg-row">
            <button
              type="button"
              className="reg-btn g"
              onClick={send}
              disabled={loading || cooldown > 0}
            >
              {cooldown > 0
                ? `Renvoyer le lien (${cooldown} s)`
                : "Renvoyer le lien"}
            </button>
          </div>
          <p className="reg-foot">
            <a
              href="#changer"
              className="log-link"
              onClick={(e) => {
                e.preventDefault();
                setSent(false);
              }}
            >
              Changer d'adresse email
            </a>
          </p>
        </div>
      )}

      <p className="reg-foot">
        <a href="/login" className="log-link">
          ← Retour à la connexion
        </a>
      </p>
    </AuthLayout>
  );
}
