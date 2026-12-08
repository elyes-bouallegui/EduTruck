import { useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import "./Inscription.css";
import "./Connexion.css";
import AuthLayout from "../../composants/MiseEnPageAuth";
import PasswordField from "../../composants/ChampMotDePasse";

/**
 * Page « Nouveau mot de passe » : ouverte depuis le lien reçu par email
 * (/reset-password?jeton=...).
 * onSubmit(jeton, nouveauMdp) : fonction async (ex: resetPassword de esbClient.js)
 */
export default function ResetPassword({ onSubmit }) {
  const [params] = useSearchParams();
  const jeton = params.get("jeton") || "";

  const [form, setForm] = useState({ motDePasse: "", confirm: "" });
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    const errors = [passwordRef, confirmRef].map((r) => r.current.validate());
    if (errors.some(Boolean)) return;
    setLoading(true);
    setError("");
    try {
      if (onSubmit) await onSubmit(jeton, form.motDePasse);
      setDone(true);
    } catch (err) {
      setError(err?.message || "Une erreur est survenue. Réessaie.");
    } finally {
      setLoading(false);
    }
  };

  const onKey = (e) => {
    if (e.key === "Enter" && e.target.tagName === "INPUT") {
      e.preventDefault();
      submit();
    }
  };

  return (
    <AuthLayout
      heading={
        <>
          Un nouveau
          <br />
          <em>départ</em> !
        </>
      }
      lead="Choisis un mot de passe solide pour protéger ton compte EduTruck."
      card={{ telephone: "Mot de passe mis à jour" }}
      cardDone={done}
      onKeyDown={jeton && !done ? onKey : undefined}
    >
      {!jeton ? (
        <div className="reg-ok">
          <div className="reg-ok-em">⚠️</div>
          <h2 className="reg-title">Lien invalide</h2>
          <p className="reg-sub">
            Ce lien est incomplet. Demande un nouveau lien de réinitialisation.
          </p>
          <div className="reg-row">
            <a
              className="reg-btn"
              href="/forgot-password"
              style={{ textAlign: "center", textDecoration: "none" }}
            >
              Demander un nouveau lien
            </a>
          </div>
        </div>
      ) : done ? (
        <div className="reg-ok">
          <div className="reg-ok-em">✅</div>
          <h2 className="reg-title">Mot de passe modifié !</h2>
          <p className="reg-sub">
            Tu peux maintenant te connecter avec ton nouveau mot de passe.
          </p>
          <div className="reg-row">
            <a
              className="reg-btn"
              href="/login"
              style={{ textAlign: "center", textDecoration: "none" }}
            >
              Se connecter
            </a>
          </div>
        </div>
      ) : (
        <>
          <h2 className="reg-title">Nouveau mot de passe</h2>
          <p className="reg-sub">
            Choisis-en un que tu n'utilises nulle part ailleurs
          </p>

          <PasswordField
            ref={passwordRef}
            label="Nouveau mot de passe"
            value={form.motDePasse}
            onChange={set("motDePasse")}
          />
          <PasswordField
            ref={confirmRef}
            id="confirm"
            label="Confirmer le mot de passe"
            value={form.confirm}
            onChange={set("confirm")}
            showMeter={false}
            matchValue={form.motDePasse}
            placeholder="Retape le mot de passe"
          />

          <div className="fld-err reg-server">{error}</div>
          {error && (
            <p className="reg-foot" style={{ marginTop: 0 }}>
              <a href="/forgot-password" className="log-link">
                Demander un nouveau lien
              </a>
            </p>
          )}

          <div className="reg-row">
            <button
              type="button"
              className="reg-btn"
              onClick={submit}
              disabled={loading}
            >
              {loading ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </>
      )}

      {!done && (
        <p className="reg-foot">
          <a href="/login" className="log-link">
            ← Retour à la connexion
          </a>
        </p>
      )}
    </AuthLayout>
  );
}
