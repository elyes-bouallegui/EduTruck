import { useMemo, useRef, useState } from "react";
import "./Inscription.css"; // réutilise la mise en page (panneau bleu + formulaire)
import "./Connexion.css";
import EmailField from "../../composants/ChampEmail";
import PasswordField from "../../composants/ChampMotDePasse";
import StudentCard from "../../composants/CarteEtudiant";
import RoadTruck from "../../composants/CamionRoute";
import useCardTilt from "../../composants/useInclinaisonCarte";

/**
 * Login : réutilise les MÊMES composants que l'inscription
 * (EmailField, PasswordField, StudentCard, RoadTruck).
 *
 * onSubmit({ email, motDePasse, remember }) : fonction async qui appelle ton service.
 * onSuccess(result) : appelée après une connexion réussie (ex: navigate("/dashboard")).
 */
export default function Login({ onSubmit, onSuccess }) {
  const [form, setForm] = useState({ email: "", motDePasse: "" });
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState("");

  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const { cardRef, tilt, untilt } = useCardTilt();
  const cardNum = useMemo(
    () => "ET-" + Math.floor(1000 + Math.random() * 9000),
    [],
  );

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    const errors = [emailRef, passwordRef].map((r) => r.current.validate());
    if (errors.some(Boolean)) return;

    setLoading(true);
    setServerError("");
    try {
      const result = onSubmit
        ? await onSubmit({
            email: form.email.trim(),
            motDePasse: form.motDePasse,
            remember,
          })
        : null;
      setDone(true); // tampon « ADMIS » sur la carte
      onSuccess?.(result);
    } catch (err) {
      setServerError(err?.message || "Identifiants incorrects.");
    } finally {
      setLoading(false);
    }
  };

  const onKey = (e) => {
    if (
      e.key === "Enter" &&
      e.target.tagName === "INPUT" &&
      e.target.type !== "checkbox"
    ) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="reg" onKeyDown={onKey}>
      {/* ---------- GAUCHE ---------- */}
      <section className="reg-left">
        <div className="reg-logo">
          Edu<b>Truck</b>
        </div>
        <h1 className="reg-big">
          Content de te
          <br />
          <em>revoir</em> !
        </h1>
        <p className="reg-lead">
          Connecte-toi pour retrouver tes cours, tes ressources et tes
          opportunités.
        </p>
        <div className="reg-chips">
          <span>📚 Cours</span>
          <span>🎬 Ressources</span>
          <span>🚀 Opportunités</span>
        </div>

        <StudentCard
          cardRef={cardRef}
          preview={null}
          nomUtilisateur={form.email.split("@")[0]}
          email={form.email}
          telephone="Bon retour parmi nous"
          cardNum={cardNum}
          done={done}
          onTilt={tilt}
          onUntilt={untilt}
        />

        <RoadTruck />
      </section>

      {/* ---------- DROITE ---------- */}
      <section className="reg-right">
        <div className="reg-panel">
          {!done ? (
            <>
              <h2 className="reg-title">Connexion</h2>
              <p className="reg-sub">
                Entre tes identifiants pour accéder à ton compte
              </p>

              <EmailField
                ref={emailRef}
                value={form.email}
                onChange={set("email")}
              />
              <PasswordField
                ref={passwordRef}
                value={form.motDePasse}
                onChange={set("motDePasse")}
                showMeter={false}
                minLength={1}
                placeholder="Ton mot de passe"
                autoComplete="current-password"
              />

              <div className="log-opts">
                <label className="log-check">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />
                  Se souvenir de moi
                </label>
                <a className="log-link" href="/forgot-password">
                  Mot de passe oublié ?
                </a>
              </div>

              <div className="fld-err reg-server">{serverError}</div>

              <div className="reg-row">
                <button
                  type="button"
                  className="reg-btn"
                  onClick={submit}
                  disabled={loading}
                >
                  {loading ? "Connexion…" : "Se connecter"}
                </button>
              </div>
            </>
          ) : (
            <div className="reg-ok">
              <div className="reg-ok-em">🎓</div>
              <h2 className="reg-title">Connexion réussie !</h2>
              <p className="reg-sub">Bienvenue à bord, ton voyage continue.</p>
            </div>
          )}

          <p className="reg-foot">
            Pas encore de compte ? <a href="/register">Créer un compte</a>
          </p>
        </div>
      </section>
    </div>
  );
}
