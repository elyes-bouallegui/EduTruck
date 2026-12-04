import { useEffect, useMemo, useState } from "react";
import "./MatieresDesign.css";

import AddSubjectForm from "../../composants/AddSubjectForm";
import AssignTeacherForm from "../../composants/AssignTeacherForm";
import TeachersPanel from "../../composants/TeachersPanel";
<<<<<<< HEAD
import AdminHeader from "./AdminHeader";
import { useAdminNotifications } from "./adminNotifications";
=======
import NotificationBell from "../../composants/NotificationBell";
import ProfileMenu from "../Etudiant/ProfileMenu";
>>>>>>> origin/main

import { Pencil, Trash, Search, X } from "../../composants/icons";
import { colorOf, plural } from "../../composants/utils";

import {
  NIVEAUX,
  FILIERES,
  COLORS,
  roleToFlags,
  roleOf,
<<<<<<< HEAD
=======
  INITIAL_NOTIFICATIONS,
>>>>>>> origin/main
} from "../../composants/data";

import {
  listerMatieres,
  creerMatiere,
  modifierMatiere,
  supprimerMatiere,
  assignerEnseignant,
  matieresParEnseignant,
  retirerAffectation,
  listerSpecialitesEnseignants,
  definirSpecialites,
} from "../../matiereClient";
import { listerUtilisateurs } from "../../esbClient";

<<<<<<< HEAD
=======
const NAV = [
  "Tableau de bord",
  "Matières",
  "Étudiants",
  "Enseignants",
  "Notes",
  "Paramètres",
];

>>>>>>> origin/main
const PAGE_SIZE = 6;

const filiereOf = (id) => FILIERES.find((f) => f.id === id);
const niveauOf = (id) => NIVEAUX.find((n) => n.id === id);

const initialsOf = (name) =>
  String(name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

// Enseignants actifs (noms via listerUtilisateurs) + spécialités et affectations (matiere-service)
async function chargerEnseignants() {
  const [users, specRows] = await Promise.all([
    listerUtilisateurs("enseignant"),
    listerSpecialitesEnseignants(),
  ]);
  const actifs = users.filter((u) => u.actif !== false && u.actif !== "false");

  return Promise.all(
    actifs.map(async (u, i) => {
      const id = Number(u.idUtilisateur);
      const { matieres } = await matieresParEnseignant(id);

      return {
        id,
        name: u.nomAffiche,
        initials: initialsOf(u.nomAffiche),
        color: COLORS[i % COLORS.length],
        specialites: specRows
          .filter((r) => r.enseignantId === id)
          .map((r) => r.specialite),
        assignments: matieres.map((m) => ({
          matiereId: m.id,
          nom_matiere: m.nom_matiere,
          niveau: m.niveau,
          filiere: m.filiere,
          specialite: m.specialite,
          isResponsable: m.isResponsable,
          isCoEnseignant: m.isCoEnseignant,
          isTP: m.isTP,
        })),
      };
    }),
  );
}

/* ================= COMPOSANT PRINCIPAL ================= */

export default function MatieresDesign({ onLogout }) {
  /* ----- Classe choisie : niveau (1, 2, 3, Master) > filière > spécialité ----- */
  const [niveau, setNiveau] = useState("1");
  const [filiereId, setFiliereId] = useState("SI");
  const [specialite, setSpecialite] = useState(FILIERES[0].specialites[0]);

  const filiere = filiereOf(filiereId);

  // Les filières proposées dépendent du niveau choisi
  const filieresOfNiveau = useMemo(
    () => FILIERES.filter((f) => f.niveaux.includes(niveau)),
    [niveau],
  );

  /* ----- Recherche + pagination (côté serveur) ----- */
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  /* ----- Données ----- */
  const [list, setList] = useState({
    matieres: [],
    totalItems: 0,
    totalPages: 0,
  });
  const [classSubjects, setClassSubjects] = useState([]); // toutes les matières de la classe
  const [totalCoef, setTotalCoef] = useState(0);
  const [teachers, setTeachers] = useState([]);
<<<<<<< HEAD
  const { pushNotification } = useAdminNotifications();
=======
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
>>>>>>> origin/main

  // Compteurs pour relancer les chargements après une écriture
  const [subjectsRev, setSubjectsRev] = useState(0);
  const [teachersRev, setTeachersRev] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modale modification
  const [editTarget, setEditTarget] = useState(null);
  const [editName, setEditName] = useState("");
  const [editCoef, setEditCoef] = useState("");
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);

  // Modale suppression
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Modale spécialités d'un enseignant
  const [specTarget, setSpecTarget] = useState(null);
  const [specChecked, setSpecChecked] = useState([]);
  const [specError, setSpecError] = useState("");
  const [specSaving, setSpecSaving] = useState(false);

  const reloadSubjects = () => setSubjectsRev((n) => n + 1);
  const reloadTeachers = () => setTeachersRev((n) => n + 1);

  /* ================= CHARGEMENTS ================= */

  // Recherche : on attend 300 ms après la dernière frappe
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  // Toutes les matières de la classe (formulaire d'affectation, coefficients, panneau)
  useEffect(() => {
    let off = false;
    listerMatieres({ niveau, filiere: filiereId, specialite })
      .then((r) => {
        if (off) return;
        setClassSubjects(r.matieres);
        setTotalCoef(r.totalCoefficients);
      })
      .catch((e) => !off && setError(e.message));
    return () => {
      off = true;
    };
  }, [niveau, filiereId, specialite, subjectsRev]);

  // Page courante de la liste (recherche + pagination)
  useEffect(() => {
    let off = false;
    setLoading(true);
    listerMatieres({
      niveau,
      filiere: filiereId,
      specialite,
      search,
      page,
      limit: PAGE_SIZE,
    })
      .then((r) => {
        if (off) return;
        setError("");
        // Dernière page vidée (suppression) : on recule d'une page
        if (r.totalPages > 0 && page > r.totalPages) {
          setPage(r.totalPages);
          return;
        }
        setList(r);
      })
      .catch((e) => !off && setError(e.message))
      .finally(() => !off && setLoading(false));
    return () => {
      off = true;
    };
  }, [niveau, filiereId, specialite, search, page, subjectsRev]);

  // Enseignants + spécialités + affectations
  useEffect(() => {
    let off = false;
    chargerEnseignants()
      .then((r) => !off && setTeachers(r))
      .catch((e) => !off && setError(e.message));
    return () => {
      off = true;
    };
  }, [teachersRev]);

  /* ----------- Données dérivées ----------- */

  const classIds = useMemo(
    () => new Set(classSubjects.map((s) => s.id)),
    [classSubjects],
  );

  const teachersOf = (matiereId) =>
    teachers.filter((t) =>
      t.assignments.some((a) => a.matiereId === matiereId),
    );

  // Enseignants de la filière = ceux qui ont au moins une spécialité de cette filière
  const filiereTeachers = useMemo(
    () =>
      teachers.filter((t) =>
        t.specialites.some((sp) => filiere.specialites.includes(sp)),
      ),
    [teachers, filiere],
  );

  // Panneau : on ajoute les enseignants sans spécialité pour pouvoir leur en définir une
  const panelTeachers = useMemo(
    () =>
      teachers.filter(
        (t) =>
          t.specialites.length === 0 ||
          t.specialites.some((sp) => filiere.specialites.includes(sp)),
      ),
    [teachers, filiere],
  );

  const classTeachersCount = filiereTeachers.filter((t) =>
    t.assignments.some((a) => classIds.has(a.matiereId)),
  ).length;

  /* ================= CHANGER DE NIVEAU / FILIERE / SPECIALITE ================= */

  const resetSearch = () => {
    setQ("");
    setSearch("");
    setPage(1);
  };

  const changeNiveau = (nid) => {
    const list = FILIERES.filter((f) => f.niveaux.includes(nid));
    if (!list.length) return;

    setNiveau(nid);
    setFiliereId(list[0].id);
    setSpecialite(list[0].specialites[0]);
    resetSearch();
  };

  const changeFiliere = (fid) => {
    const f = filiereOf(fid);

    setFiliereId(fid);
    setSpecialite(f.specialites[0]);
    resetSearch();
  };

  const changeSpecialite = (sp) => {
    setSpecialite(sp);
    resetSearch();
  };

<<<<<<< HEAD
=======
  /* ================= NOTIFICATIONS ================= */

  const pushNotification = (title, text) =>
    setNotifications((prev) => [
      { id: Date.now(), title, text, time: "à l'instant", read: false },
      ...prev,
    ]);

  const markRead = (id) =>
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );

  const markAllRead = () =>
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));

>>>>>>> origin/main
  /* ================= AJOUTER MATIERE ================= */

  // Retourne null si OK, sinon le message d'erreur du backend
  const handleAddSubject = async ({
    nom_matiere,
    coefficient,
    specialite: spec,
  }) => {
    try {
      await creerMatiere({
        nom_matiere,
        coefficient,
        niveau,
        filiere: filiereId,
        specialite: spec,
      });
      pushNotification(
        "Nouvelle matière ajoutée",
        `« ${nom_matiere} » ajoutée à ${filiere.short} · ${spec}`,
      );
      reloadSubjects();
      return null;
    } catch (e) {
      return e.message;
    }
  };

  /* ================= ASSIGNER MATIERE ================= */

  // Retourne { ok, text }
  const handleAssign = async (matiereId, enseignantId, role) => {
    const subject = classSubjects.find((s) => s.id === matiereId);
    const teacher = teachers.find((t) => t.id === enseignantId);

    try {
      const r = await assignerEnseignant({
        enseignantId,
        matiereId,
        ...roleToFlags(role),
      });
      pushNotification(
        "Matière assignée",
        `« ${subject?.nom_matiere} » assignée à ${teacher?.name} (${role})`,
      );
      reloadTeachers();
      return { ok: true, text: r.message };
    } catch (e) {
      return { ok: false, text: e.message };
    }
  };

  /* ================= RETIRER UNE AFFECTATION ================= */

  const handleUnassign = async (enseignantId, matiereId) => {
    try {
      await retirerAffectation({ enseignantId, matiereId });
      setError("");
      reloadTeachers();
    } catch (e) {
      setError(e.message);
    }
  };

  /* ================= SPECIALITES D'UN ENSEIGNANT ================= */

  const openSpecialites = (teacher) => {
    setSpecTarget(teacher);
    setSpecChecked(teacher.specialites);
    setSpecError("");
  };

  const toggleSpecialite = (sp) =>
    setSpecChecked((prev) =>
      prev.includes(sp) ? prev.filter((x) => x !== sp) : [...prev, sp],
    );

  const handleSaveSpecialites = async () => {
    setSpecSaving(true);
    try {
      await definirSpecialites({
        enseignantId: specTarget.id,
        specialites: specChecked,
      });
      setSpecTarget(null);
      reloadTeachers();
    } catch (e) {
      setSpecError(e.message);
    } finally {
      setSpecSaving(false);
    }
  };

  /* ================= MODIFIER MATIERE ================= */

  const openEdit = (subject) => {
    setEditTarget(subject);
    setEditName(subject.nom_matiere);
    setEditCoef(String(subject.coefficient).replace(".", ","));
    setEditError("");
  };

  const handleEdit = async () => {
    const coefNum = parseFloat(String(editCoef).replace(",", "."));
    const updatedName = editName.trim();

    if (!updatedName) {
      setEditError("Le nom de la matière est obligatoire.");
      return;
    }

    if (isNaN(coefNum) || coefNum <= 0 || coefNum > 5) {
      setEditError("Le coefficient doit être un nombre entre 0 et 5.");
      return;
    }

    setSaving(true);
    try {
      await modifierMatiere({
        id: editTarget.id,
        nom_matiere: updatedName,
        coefficient: Math.round(coefNum * 100) / 100,
        description: editTarget.description,
        niveau: editTarget.niveau,
        filiere: editTarget.filiere,
        specialite: editTarget.specialite,
      });
      setEditTarget(null);
      reloadSubjects();
      reloadTeachers(); // le nom de la matière apparaît aussi dans les affectations
    } catch (e) {
      setEditError(e.message);
    } finally {
      setSaving(false);
    }
  };

  /* ================= SUPPRIMER MATIERE ================= */

  const handleDelete = async () => {
    if (!deleteTarget) return;

    setDeleting(true);
    try {
      await supprimerMatiere(deleteTarget.id);
      pushNotification(
        "Matière supprimée",
        `« ${deleteTarget.nom_matiere} » a été supprimée de ${filiereOf(deleteTarget.filiere)?.short}.`,
      );
      setDeleteTarget(null);
      reloadSubjects();
      reloadTeachers(); // les affectations liées sont supprimées côté backend
    } catch (e) {
      setDeleteError(e.message);
    } finally {
      setDeleting(false);
    }
  };

  /* ================= AFFICHAGE ================= */

  return (
    <div className="mat">
<<<<<<< HEAD
      <AdminHeader onLogout={onLogout} />

      <main id="admin-main" tabIndex={-1}>
        {/* TITRE */}

        <section className="mat-intro">
=======
      {/* HEADER */}

      <header className="mat-head">
        <div className="mat-logo">
          EduTruck<i>.</i>
        </div>

        <nav className="mat-nav">
          {NAV.map((n) => (
            <a key={n} href="#!" className={n === "Matières" ? "on" : ""}>
              {n}
            </a>
          ))}
        </nav>

        <div className="mat-right">
          <NotificationBell
            notifications={notifications}
            onMarkRead={markRead}
            onMarkAllRead={markAllRead}
          />

          <ProfileMenu onLogout={onLogout} />
        </div>
      </header>

      {/* TITRE */}

      <section className="mat-intro">
>>>>>>> origin/main
        <h1 className="mat-title">
          Organise tes matières,{" "}
          <span className="mat-chip">
            {plural(classSubjects.length, "matière")}
          </span>{" "}
          pour {plural(classTeachersCount, "enseignant")}.
        </h1>

        <p className="mat-sub">
          Choisis le niveau, la filière et la spécialité, puis ajoute les
          matières et assigne les enseignants selon leur spécialité.
        </p>
      </section>

      {error && <p className="mat-error">{error}</p>}

      {/* CHOIX DU NIVEAU / FILIERE / SPECIALITE */}

      <section className="mat-card mat-context">
        <div className="mat-ctx-group">
          <span className="mat-ctx-label">Niveau</span>
          <div className="mat-seg" role="group" aria-label="Niveau">
            {NIVEAUX.map((n) => (
              <button
                key={n.id}
                type="button"
                className={"mat-seg-btn" + (n.id === niveau ? " on" : "")}
                aria-pressed={n.id === niveau}
                onClick={() => changeNiveau(n.id)}
              >
                {n.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mat-ctx-group">
          <span className="mat-ctx-label">Filière</span>
          <div className="mat-seg" role="group" aria-label="Filière">
            {filieresOfNiveau.map((f) => (
              <button
                key={f.id}
                type="button"
                className={"mat-seg-btn" + (f.id === filiereId ? " on" : "")}
                aria-pressed={f.id === filiereId}
                title={f.nom}
                onClick={() => changeFiliere(f.id)}
              >
                {f.short}
              </button>
            ))}
          </div>
        </div>

        <div className="mat-ctx-group">
          <span className="mat-ctx-label">Spécialité / parcours</span>
          <div className="mat-seg" role="group" aria-label="Spécialité">
            {filiere.specialites.map((sp) => (
              <button
                key={sp}
                type="button"
                className={"mat-seg-btn" + (sp === specialite ? " on" : "")}
                aria-pressed={sp === specialite}
                onClick={() => changeSpecialite(sp)}
              >
                {sp}
              </button>
            ))}
          </div>
        </div>

        <div className="mat-ctx-sum">
          Niveau et filière sélectionnés
          <b>
            {niveauOf(niveau).label} · {filiere.nom}
          </b>
        </div>
      </section>

      {/* FORMULAIRES (composants séparés) */}

      <section className="mat-grid2">
        <AddSubjectForm
          filiere={filiere}
          specialite={specialite}
          onAdd={handleAddSubject}
        />

        <AssignTeacherForm
          classSubjects={classSubjects}
          filiereTeachers={filiereTeachers}
          onAssign={handleAssign}
        />
      </section>

      {/* LISTE ET INFORMATIONS */}

      <section className="mat-grid3">
        {/* LISTE DES MATIERES */}

        <div className="mat-card mat-subjects-card">
          <div className="mat-listhead">
            <h2>Matières</h2>

            <label className="mat-search">
              <Search />

              <input
                type="search"
                id="rechercheMatiere"
                name="rechercheMatiere"
                placeholder="Rechercher..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
          </div>

          <div className="mat-subject-list">
            {list.matieres.map((s, index) => {
              const assigned = teachersOf(s.id);

              return (
                <div className="mat-row" key={s.id}>
                  <span
                    className="mat-id"
                    style={{ background: colorOf(s.id) }}
                  >
                    {(page - 1) * PAGE_SIZE + index + 1}
                  </span>

                  <div className="mat-name">
                    <b>{s.nom_matiere}</b>
                    <small>
                      {s.specialite} · {filiereOf(s.filiere)?.short}
                    </small>
                  </div>

                  <div className="mat-coef">
                    <b>{s.coefficient.toFixed(2).replace(".", ",")}</b>
                    <small>coef.</small>
                  </div>

                  <span
                    className="mat-tag"
                    title={assigned
                      .map((t) => {
                        const a = t.assignments.find(
                          (x) => x.matiereId === s.id,
                        );
                        return `${t.name} (${roleOf(a)})`;
                      })
                      .join(", ")}
                  >
                    {plural(assigned.length, "enseignant")}
                  </span>

                  <button
                    type="button"
                    className="mat-ico"
                    aria-label={`Modifier ${s.nom_matiere}`}
                    onClick={() => openEdit(s)}
                  >
                    <Pencil />
                  </button>

                  <button
                    type="button"
                    className="mat-ico danger"
                    aria-label={`Supprimer ${s.nom_matiere}`}
                    onClick={() => {
                      setDeleteError("");
                      setDeleteTarget(s);
                    }}
                  >
                    <Trash />
                  </button>
                </div>
              );
            })}

            {list.matieres.length === 0 && (
              <p className="mat-empty">
                {loading
                  ? "Chargement…"
                  : search
                    ? "Aucune matière trouvée."
                    : "Aucune matière dans cette spécialité. Ajoutes-en une."}
              </p>
            )}
          </div>

          <div className="mat-pager">
            {Array.from({ length: list.totalPages }, (_, i) => i + 1).map(
              (p) => (
                <span
                  key={p}
                  className={p === page ? "on" : ""}
                  style={{ cursor: "pointer" }}
                  onClick={() => setPage(p)}
                >
                  {p}
                </span>
              ),
            )}

            <em>
              {list.totalItems} matière{list.totalItems > 1 ? "s" : ""} trouvée
              {list.totalItems > 1 ? "s" : ""}
            </em>
          </div>
        </div>

        {/* COLONNE DROITE */}

        <aside className="mat-sidebar">
          <TeachersPanel
            filiere={filiere}
            specialite={specialite}
            teachers={panelTeachers}
            classIds={classIds}
            onUnassign={handleUnassign}
            onEditSpecialites={openSpecialites}
          />

          {/* COEFFICIENTS */}

          <div className="mat-card mat-coefficients-card">
            <h2>
              Coefficients
              <small>total {totalCoef}</small>
            </h2>

            <div className="mat-bar">
              {classSubjects.map((s) => (
                <span
                  key={s.id}
                  style={{ flex: s.coefficient, background: colorOf(s.id) }}
                />
              ))}
            </div>

            <div className="mat-legend">
              {classSubjects.map((s) => (
                <span key={s.id}>
                  <i style={{ background: colorOf(s.id) }} />
                  {s.nom_matiere}
                  <small>{s.coefficient}</small>
                </span>
              ))}
            </div>
          </div>
        </aside>
      </section>
<<<<<<< HEAD
      </main>
=======
>>>>>>> origin/main

      {/* MODALE MODIFIER */}

      {editTarget && (
        <div className="mat-modal-bg" onClick={() => setEditTarget(null)}>
          <div className="mat-modal" onClick={(e) => e.stopPropagation()}>
            <div className="mat-modal-head">
              <h3>Modifier la matière</h3>

              <button
                type="button"
                className="mat-modal-x"
                onClick={() => setEditTarget(null)}
                aria-label="Fermer"
              >
                <X />
              </button>
            </div>

            <label className="mat-f">
              <span>Nom de la matière</span>

              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </label>

            <label className="mat-f">
              <span>Coefficient /5</span>

              <input
                type="text"
                inputMode="decimal"
                value={editCoef}
                onChange={(e) => setEditCoef(e.target.value)}
              />
            </label>

            {editError && <p className="mat-error">{editError}</p>}

            <div className="mat-modal-actions">
              <button
                type="button"
                className="mat-btn ghost"
                onClick={() => setEditTarget(null)}
              >
                Annuler
              </button>

              <button
                type="button"
                className="mat-btn"
                onClick={handleEdit}
                disabled={saving}
              >
                {saving ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALE SUPPRIMER */}

      {deleteTarget && (
        <div className="mat-modal-bg" onClick={() => setDeleteTarget(null)}>
          <div className="mat-modal small" onClick={(e) => e.stopPropagation()}>
            <div className="mat-modal-head">
              <h3>Supprimer la matière</h3>

              <button
                type="button"
                className="mat-modal-x"
                onClick={() => setDeleteTarget(null)}
                aria-label="Fermer"
              >
                <X />
              </button>
            </div>

            <p className="mat-modal-text">
              Voulez-vous vraiment supprimer <b>{deleteTarget.nom_matiere}</b> (
              {filiereOf(deleteTarget.filiere)?.short} ·{" "}
              {deleteTarget.specialite}) ? Les affectations des enseignants à
              cette matière seront retirées. Cette action est irréversible.
            </p>

            {deleteError && <p className="mat-error">{deleteError}</p>}

            <div className="mat-modal-actions">
              <button
                type="button"
                className="mat-btn ghost"
                onClick={() => setDeleteTarget(null)}
              >
                Annuler
              </button>

              <button
                type="button"
                className="mat-btn danger"
                onClick={handleDelete}
                disabled={deleting}
              >
                <Trash />
                {deleting ? "Suppression…" : "Supprimer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALE SPECIALITES D'UN ENSEIGNANT */}

      {specTarget && (
        <div className="mat-modal-bg" onClick={() => setSpecTarget(null)}>
          <div className="mat-modal" onClick={(e) => e.stopPropagation()}>
            <div className="mat-modal-head">
              <h3>Spécialités de {specTarget.name}</h3>

              <button
                type="button"
                className="mat-modal-x"
                onClick={() => setSpecTarget(null)}
                aria-label="Fermer"
              >
                <X />
              </button>
            </div>

            <div style={{ maxHeight: 320, overflowY: "auto" }}>
              {FILIERES.map((f) => (
                <div key={f.id} style={{ marginBottom: 10 }}>
                  <b style={{ fontSize: 12 }}>
                    {f.short} · {f.nom}
                  </b>

                  {f.specialites.map((sp) => (
                    <label
                      key={sp}
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        fontSize: 13,
                        padding: "3px 0",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={specChecked.includes(sp)}
                        onChange={() => toggleSpecialite(sp)}
                      />
                      {sp}
                    </label>
                  ))}
                </div>
              ))}
            </div>

            {specError && <p className="mat-error">{specError}</p>}

            <div className="mat-modal-actions">
              <button
                type="button"
                className="mat-btn ghost"
                onClick={() => setSpecTarget(null)}
              >
                Annuler
              </button>

              <button
                type="button"
                className="mat-btn"
                onClick={handleSaveSpecialites}
                disabled={specSaving}
              >
                {specSaving ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
