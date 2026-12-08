import { useMemo, useState } from "react";
import { Users } from "./icones";
import { ROLES } from "./donnees";
import "./FormulaireAffectationEnseignant.css";

const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;

/* Formulaire "Assigner à un enseignant".
   classSubjects   : matières de la classe ({ id, nom_matiere, specialite, ... })
   filiereTeachers : enseignants ({ id, name, specialites, ... })
   onAssign(matiereId, enseignantId, role) est asynchrone et doit retourner { ok, text }. */

export default function AssignTeacherForm({
  classSubjects,
  filiereTeachers,
  onAssign,
}) {
  const [subjectId, setSubjectId] = useState(null);
  const [teacherId, setTeacherId] = useState(null);
  const [role, setRole] = useState(ROLES[0]);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  // Matière choisie (fallback sur la première de la liste)
  const selectedSubject = useMemo(
    () =>
      classSubjects.find((s) => s.id === subjectId) || classSubjects[0] || null,
    [classSubjects, subjectId],
  );

  // Seuls les enseignants ayant la spécialité de la matière
  const compatibleTeachers = useMemo(
    () =>
      selectedSubject
        ? filiereTeachers.filter((t) =>
            t.specialites.includes(selectedSubject.specialite),
          )
        : [],
    [filiereTeachers, selectedSubject],
  );

  const selectedTeacher = useMemo(
    () =>
      compatibleTeachers.find((t) => t.id === teacherId) ||
      compatibleTeachers[0] ||
      null,
    [compatibleTeachers, teacherId],
  );

  const handleAssign = async () => {
    if (!selectedSubject) {
      setMsg({ ok: false, text: "Aucune matière dans cette spécialité." });
      return;
    }

    if (!selectedTeacher) {
      setMsg({
        ok: false,
        text: `Aucun enseignant n'a la spécialité « ${selectedSubject.specialite} ».`,
      });
      return;
    }

    setBusy(true);
    const result = await onAssign(selectedSubject.id, selectedTeacher.id, role);
    setBusy(false);
    setMsg(result);

    if (result.ok) {
      setTimeout(() => setMsg(null), 3000);
    }
  };

  return (
    <div className="atf-card">
      <div className="atf-head">
        <div className="atf-ico">
          <Users />
        </div>
        <h2>Assigner à un enseignant</h2>
      </div>

      <div className="atf-form">
        <label className="atf-field grow">
          <span>Matière</span>
          <select
            id="matiere"
            name="matiere"
            value={selectedSubject?.id ?? ""}
            onChange={(e) => setSubjectId(Number(e.target.value))}
            disabled={classSubjects.length === 0}
          >
            {classSubjects.length === 0 && (
              <option value="">Aucune matière</option>
            )}
            {classSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nom_matiere} · {s.specialite}
              </option>
            ))}
          </select>
        </label>

        <label className="atf-field grow">
          <span>Enseignant</span>
          <select
            id="enseignant"
            name="enseignant"
            value={selectedTeacher?.id ?? ""}
            onChange={(e) => setTeacherId(Number(e.target.value))}
            disabled={compatibleTeachers.length === 0}
          >
            {compatibleTeachers.length === 0 && (
              <option value="">Aucun enseignant compatible</option>
            )}
            {compatibleTeachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} — {t.specialites.join(", ")}
              </option>
            ))}
          </select>
        </label>
      </div>

      {selectedSubject && (
        <p
          className={
            "atf-hint" + (compatibleTeachers.length === 0 ? " warn" : "")
          }
        >
          Spécialité requise : <b>{selectedSubject.specialite}</b> ·{" "}
          {compatibleTeachers.length === 0
            ? "aucun enseignant compatible (définis les spécialités dans le panneau Enseignants)"
            : plural(compatibleTeachers.length, "enseignant") +
              " compatible" +
              (compatibleTeachers.length > 1 ? "s" : "")}
        </p>
      )}

      <div className="atf-pills">
        {ROLES.map((r) => (
          <span
            key={r}
            className={r === role ? "on" : ""}
            onClick={() => setRole(r)}
          >
            {r}
          </span>
        ))}
      </div>

      {msg && <p className={`atf-flash ${msg.ok ? "ok" : ""}`}>{msg.text}</p>}

      <button
        type="button"
        className="atf-btn"
        onClick={handleAssign}
        disabled={!selectedSubject || !selectedTeacher || busy}
      >
        <Users size={16} />
        {busy ? "Assignation…" : "Assigner la matière"}
      </button>
    </div>
  );
}
