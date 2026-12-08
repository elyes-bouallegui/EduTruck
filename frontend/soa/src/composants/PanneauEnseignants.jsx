import { Chevron } from "./icones";
import { colorOf } from "./utilitaires";
import { roleOf } from "./donnees";
import "./PanneauEnseignants.css";

/* Colonne "Enseignants et matières".
   teachers : [{ id, name, initials, color, specialites: [texte],
                 assignments: [{ matiereId, nom_matiere, niveau, filiere, specialite,
                                 isResponsable, isCoEnseignant, isTP }] }]
   Au survol d'une ligne (avatar / nom), un popover apparaît
   avec les informations détaillées de l'enseignant.
   Le bouton « Spécialités » ouvre l'édition des spécialités (onEditSpecialites). */

export default function TeachersPanel({
  filiere,
  specialite,
  teachers,
  classIds,
  onUnassign,
  onEditSpecialites,
}) {
  return (
    <div className="tp-card">
      <h2 className="tp-title">
        Enseignants et matières
        <small>
          {filiere.short} · {specialite}
        </small>
      </h2>

      {teachers.length === 0 && (
        <p className="tp-none">Aucun enseignant dans cette filière.</p>
      )}

      {teachers.map((t) => {
        const mine = t.assignments.filter((a) => classIds.has(a.matiereId));

        return (
          <div className="tp-teacher" key={t.id}>
            <span className="tp-av" style={{ background: t.color }}>
              {t.initials}
            </span>

            <div className="tp-info">
              <b>{t.name}</b>
              <small>
                {t.specialites.length > 0
                  ? t.specialites.join(" · ")
                  : "Aucune spécialité définie"}
              </small>

              <div className="tp-tags">
                {mine.length === 0 && (
                  <em className="tp-none">
                    Aucune matière dans cette spécialité
                  </em>
                )}

                {mine.map((a) => (
                  <span key={a.matiereId} title={roleOf(a)}>
                    {a.nom_matiere}
                    <button
                      type="button"
                      aria-label={`Retirer ${a.nom_matiere} à ${t.name}`}
                      onClick={() => onUnassign(t.id, a.matiereId)}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onEditSpecialites(t)}
                style={{
                  marginTop: 6,
                  background: "none",
                  border: 0,
                  padding: 0,
                  color: "#4a56c4",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                  textDecoration: "underline",
                }}
              >
                Modifier les spécialités
              </button>
            </div>

            <Chevron />

            {/* ---- POPOVER AU SURVOL (avatar / nom) ---- */}
            <div className="tp-pop" role="tooltip">
              <div className="tp-pop-head">
                <span className="tp-av sm" style={{ background: t.color }}>
                  {t.initials}
                </span>
                <div>
                  <b>{t.name}</b>
                  <small>
                    {t.specialites.length > 0
                      ? t.specialites.join(" · ")
                      : "Aucune spécialité définie"}
                  </small>
                </div>
              </div>

              <div className="tp-pop-body">
                <span className="tp-pop-label">Matières affectées</span>

                {t.assignments.length === 0 && (
                  <em className="tp-none">Aucune matière affectée</em>
                )}

                {t.assignments.map((a) => (
                  <div className="tp-pop-row" key={a.matiereId}>
                    <i style={{ background: colorOf(a.matiereId) }} />
                    <span>{a.nom_matiere}</span>
                    <em>{roleOf(a)}</em>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
