import { useRef, useState } from "react";
import "../Etudiant/Inscription.css";
import "../Etudiant/Connexion.css";
import AuthLayout from "../../composants/MiseEnPageAuth";
import EmailField from "../../composants/ChampEmail";
import PasswordField from "../../composants/ChampMotDePasse";

/** Textes de chaque espace (même page, deux configurations) */
const PORTALS = {
  enseignant: {
    heading: (
      <>
        Espace
        <br />
        <em>enseignant</em>
      </>
    ),
    lead: "Connecte-toi avec l'email professionnel et le mot de passe fournis par l'administration.",
    title: "Connexion enseignant",
    sub: "Utilise tes identifiants professionnels",
    emailLabel: "Email professionnel",
    badge: "EduTruck · Enseignant",
    cardLine: "Accès enseignant",
  },
  admin: {
    heading: (
      <>
        Espace
        <br />
        <em>administration</em>
      </>
    ),
    lead: "Crée les comptes enseignants et gère les accès de la plateforme.",
    title: "Connexion administrateur",
    sub: "Accès réservé à l'administration",
    emailLabel: "Email administrateur",
    badge: "EduTruck · Admin",
    cardLine: "Accès administration",
  },
};

/**
 * Page de connexion d'un espace réservé (enseignant ou admin).
 * Les comptes enseignants sont créés par l'admin (page AdminTeachers) avec un mot de
 * passe TEMPORAIRE : à la 1re connexion, l'enseignant doit en choisir un nouveau.
 *
 * Props :
 *   portal            "enseignant" | "admin"
 *   onLogin(email, motDePasse, remember) -> { nomAffiche, doitChangerMotDePasse, ... }
 *   onChangePassword(currentPassword, nouveauMdp)
 *   onSuccess(result) : appelée une fois connecté (ex: navigate("/enseignant"))
 */
export default function PortalLogin({
  portal = "enseignant",
  onLogin,
  onChangePassword,
  onSuccess,
}) {
  const cfg = PORTALS[portal] || PORTALS.enseignant;

  const [step, setStep] = useState("login"); // login | change | done
  const [form, setForm] = useState({
    email: "",
    motDePasse: "",
    nouveauMdp: "",
    confirm: "",
  });
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [session, setSession] = useState(null);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const newRef = useRef(null);
  const confirmRef = useRef(null);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const finish = (r) => {
    setStep("done");
    onSuccess?.(r);
  };

  const submitLogin = async () => {
    const errs = [emailRef, passwordRef].map((r) => r.current.validate());
    if (errs.some(Boolean)) return;
    setLoading(true);
    setError("");
    try {
      const r = await onLogin(form.email.trim(), form.motDePasse, remember);
      if (r.doitChangerMotDePasse) {
        setSession(r);
        setStep("change"); // mot de passe temporaire : changement obligatoire
      } else {
        setSession(r);
        finish(r);
      }
    } catch (err) {
      setError(err?.message || "Identifiants incorrects.");
    } finally {
      setLoading(false);
    }
  };

  const submitChange = async () => {
    const errs = [newRef, confirmRef].map((r) => r.current.validate());
    if (errs.some(Boolean)) return;
    if (form.nouveauMdp === form.motDePasse) {
      setError("Choisis un mot de passe différent du mot de passe temporaire.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await onChangePassword(form.motDePasse, form.nouveauMdp);
      finish({ ...session, doitChangerMotDePasse: false });
    } catch (err) {
      setError(err?.message || "Une erreur est survenue. Réessaie.");
    } finally {
      setLoading(false);
    }
  };

  const onKey = (e) => {
    if (
      e.key !== "Enter" ||
      e.target.tagName !== "INPUT" ||
      e.target.type === "checkbox"
    )
      return;
    e.preventDefault();
    if (step === "login") submitLogin();
    if (step === "change") submitChange();
  };

  return (
    <AuthLayout
      heading={cfg.heading}
      lead={cfg.lead}
      badge={cfg.badge}
      card={{
        nomUtilisateur: form.email.split("@")[0],
        email: form.email,
        telephone: cfg.cardLine,
      }}
      cardDone={step === "done"}
      onKeyDown={onKey}
    >
      {step === "login" && (
        <>
          <h2 className="reg-title">{cfg.title}</h2>
          <p className="reg-sub">{cfg.sub}</p>

          <EmailField
            ref={emailRef}
            value={form.email}
            onChange={set("email")}
            label={cfg.emailLabel}
          />
          <PasswordField
            ref={passwordRef}
            value={form.motDePasse}
            onChange={set("motDePasse")}
            showMeter={false}
            minLength={1}
            placeholder="Mot de passe fourni par l'administration"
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

          <div className="fld-err reg-server">{error}</div>

          <div className="reg-row">
            <button
              type="button"
              className="reg-btn"
              onClick={submitLogin}
              disabled={loading}
            >
              {loading ? "Connexion…" : "Se connecter"}
            </button>
          </div>

          {portal === "enseignant" && (
            <p className="reg-foot">
              Pas encore d'accès ? Ton compte est créé par l'administration.
            </p>
          )}
        </>
      )}

      {step === "change" && (
        <>
          <h2 className="reg-title">Choisis ton mot de passe</h2>
          <p className="reg-sub">
            Bienvenue {session?.nomAffiche} ! Pour ta sécurité, remplace le mot
            de passe temporaire par le tien.
          </p>

          <PasswordField
            ref={newRef}
            id="nouveauMdp"
            label="Nouveau mot de passe"
            value={form.nouveauMdp}
            onChange={set("nouveauMdp")}
          />
          <PasswordField
            ref={confirmRef}
            id="confirm"
            label="Confirmer le mot de passe"
            value={form.confirm}
            onChange={set("confirm")}
            showMeter={false}
            matchValue={form.nouveauMdp}
            placeholder="Retape le mot de passe"
          />

          <div className="fld-err reg-server">{error}</div>

          <div className="reg-row">
            <button
              type="button"
              className="reg-btn"
              onClick={submitChange}
              disabled={loading}
            >
              {loading ? "Enregistrement…" : "Enregistrer et continuer"}
            </button>
          </div>
        </>
      )}

      {step === "done" && (
        <div className="reg-ok">
          <div className="reg-ok-em">🎓</div>
          <h2 className="reg-title">Connexion réussie !</h2>
          <p className="reg-sub">
            Bienvenue {session?.nomAffiche}, redirection en cours…
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
