import "./CarteEtudiant.css";

/**
 * Carte "live" : se remplit pendant la saisie.
 * Props : cardRef, preview, nomUtilisateur, email, telephone, cardNum, done, onTilt, onUntilt,
 *         badge (texte en haut à gauche, "EduTruck · Étudiant" par défaut)
 */
export default function StudentCard({
  cardRef,
  preview,
  nomUtilisateur,
  email,
  telephone,
  cardNum,
  done,
  onTilt,
  onUntilt,
  badge = "EduTruck · Étudiant",
}) {
  return (
    <div
      ref={cardRef}
      className={"stcard" + (done ? " done" : "")}
      onMouseMove={onTilt}
      onMouseLeave={onUntilt}
    >
      <div className="stcard-shine" />
      <div className="stcard-top">
        <span>{badge}</span>
        <div className="stcard-chip" />
      </div>
      <div className="stcard-main">
        <div
          className="stcard-photo"
          style={preview ? { backgroundImage: `url(${preview})` } : undefined}
        >
          {!preview && (nomUtilisateur.trim()[0]?.toUpperCase() || "?")}
        </div>
        <div className="stcard-info">
          <div className="stcard-name">
            {nomUtilisateur.trim() || "Ton nom"}
          </div>
          <div className="stcard-line">{email.trim() || "ton@email.com"}</div>
          <div className="stcard-line">{telephone}</div>
        </div>
      </div>
      <div className="stcard-stamp">ADMIS</div>
      <div className="stcard-bars" />
      <div className="stcard-foot">
        <span>N° {cardNum}</span>
        <span>Valide 2026–2027</span>
      </div>
    </div>
  );
}
