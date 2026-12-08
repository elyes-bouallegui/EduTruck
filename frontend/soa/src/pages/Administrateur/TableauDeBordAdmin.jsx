import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminHeader from "./EnTeteAdmin";
import { useAdminPrefs } from "./stockagePrefsAdmin";
import { formatLockCountdown } from "./sessionDeverrouillageListe";
import { FILIERES, NIVEAUX } from "../../composants/donnees";
import {
  getJetonListeEnseignants,
  getJetonPrive,
  getNomAffiche,
  listerUtilisateurs,
} from "../../clientEsb";
import { listerEtudiantsAdmin } from "../../clientEtudiants";
import {
  listerMatieres,
  listerSpecialitesEnseignants,
} from "../../clientMatiere";
import { listerEvaluations } from "../../clientNotes";
import {
  STATUT as STATUT_SOUM,
  useSoumissions,
} from "../Enseignant/utils/soumissions";
import {
  STATUT as STATUT_DEM,
  useDemandes,
} from "../Etudiant/utils/demandesUniversite";
import "./TableauDeBordAdmin.css";

const TYPE_EVAL_LABELS = {
  EXAM: "Examen",
  DS: "DS",
  TP: "TP",
  TD: "TD",
  CONTROLE: "Contrôle",
};

const formatDateShort = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTimeShort = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

async function measureService(fn) {
  const start = performance.now();
  try {
    const data = await fn();
    return {
      ok: true,
      ms: Math.max(1, Math.round(performance.now() - start)),
      error: "",
      data,
    };
  } catch (err) {
    return {
      ok: false,
      ms: Math.max(1, Math.round(performance.now() - start)),
      error: err?.message || "Service indisponible",
      data: null,
    };
  }
}

async function fetchAllPages(fetchPage, extractItems, maxPages = 10) {
  const first = await fetchPage(1);
  const all = [...extractItems(first)];
  const totalPages = Math.min(Number(first.totalPages) || 1, maxPages);
  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) => fetchPage(i + 2)),
    );
    rest.forEach((r) => all.push(...extractItems(r)));
  }
  return { first, items: all };
}

const filiereLabel = (code) =>
  FILIERES.find((f) => f.id === code)?.short || code || "—";

const niveauLabel = (id) =>
  NIVEAUX.find((n) => n.id === id)?.label || (id ? `Niveau ${id}` : "—");

export default function AdminDashboard({ onLogout }) {
  const uid = useId().replace(/:/g, "");
  const filterLegendId = `dash-lvl-${uid}`;
  const tableTitleId = `dash-tbl-${uid}`;

  const prefs = useAdminPrefs();
  const soumissions = useSoumissions();
  const demandes = useDemandes();
  const adminName = getNomAffiche() || "Administrateur";

  const [levelFilter, setLevelFilter] = useState("ALL");
  const [tableView, setTableView] = useState("evaluations"); // "evaluations" | "enseignants"
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");
  const [lockSession, setLockSession] = useState(() => getJetonPrive());
  const [teachersLockSession, setTeachersLockSession] = useState(() =>
    getJetonListeEnseignants(),
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [snapshot, setSnapshot] = useState({
    teachers: [],
    studentUsers: [],
    etudiantProfiles: [],
    totalEtudiantProfiles: 0,
    matieres: [],
    totalMatieres: 0,
    totalCoefficients: 0,
    specialties: [],
    evaluations: [],
    totalEvaluations: 0,
    services: {
      auth: { ok: true, ms: 0, error: "" },
      etudiants: { ok: true, ms: 0, error: "" },
      matiere: { ok: true, ms: 0, error: "" },
      notes: { ok: true, ms: 0, error: "" },
    },
  });

  const applyDashboardSnapshot = useCallback(
    async (isManual = false) => {
      const [authRes, etudRes, matRes, notesRes] = await Promise.all([
        measureService(async () => {
          const [teachers, studentUsers] = await Promise.all([
            listerUtilisateurs("enseignant"),
            listerUtilisateurs("etudiant"),
          ]);
          return { teachers, studentUsers };
        }),
        measureService(() =>
          fetchAllPages(
            (page) =>
              listerEtudiantsAdmin({
                page,
                limit: 100,
                inclureInactifs: true,
                masquerPrive: true,
              }),
            (r) => r.etudiants || [],
          ),
        ),
        measureService(async () => {
          const [{ first, items }, specialties] = await Promise.all([
            fetchAllPages(
              (page) => listerMatieres({ page, limit: 100 }),
              (r) => r.matieres || [],
            ),
            listerSpecialitesEnseignants(),
          ]);
          return { first, items, specialties };
        }),
        measureService(() => listerEvaluations({ page: 1, limit: 100 })),
      ]);

      setSnapshot((prev) => ({
        teachers: authRes.ok ? authRes.data.teachers : prev.teachers,
        studentUsers: authRes.ok
          ? authRes.data.studentUsers
          : prev.studentUsers,
        etudiantProfiles: etudRes.ok
          ? etudRes.data.items
          : prev.etudiantProfiles,
        totalEtudiantProfiles: etudRes.ok
          ? (etudRes.data.first.totalItems ?? etudRes.data.items.length)
          : prev.totalEtudiantProfiles,
        matieres: matRes.ok ? matRes.data.items : prev.matieres,
        totalMatieres: matRes.ok
          ? (matRes.data.first.totalItems ?? matRes.data.items.length)
          : prev.totalMatieres,
        totalCoefficients: matRes.ok
          ? (matRes.data.first.totalCoefficients ?? 0)
          : prev.totalCoefficients,
        specialties: matRes.ok ? matRes.data.specialties : prev.specialties,
        evaluations: notesRes.ok
          ? notesRes.data.evaluations || []
          : prev.evaluations,
        totalEvaluations: notesRes.ok
          ? (notesRes.data.totalItems ??
            (notesRes.data.evaluations || []).length)
          : prev.totalEvaluations,
        services: {
          auth: { ok: authRes.ok, ms: authRes.ms, error: authRes.error },
          etudiants: { ok: etudRes.ok, ms: etudRes.ms, error: etudRes.error },
          matiere: { ok: matRes.ok, ms: matRes.ms, error: matRes.error },
          notes: { ok: notesRes.ok, ms: notesRes.ms, error: notesRes.error },
        },
      }));

      const syncedAt = new Date().toISOString();
      setLastSync(syncedAt);
      setLockSession(getJetonPrive());
      setTeachersLockSession(getJetonListeEnseignants());
      setLoading(false);
      setRefreshing(false);
      if (isManual) {
        setStatusAnnouncement(
          `Tableau de bord actualisé à ${new Date(syncedAt).toLocaleTimeString("fr-FR")}.`,
        );
      }
    },
    [],
  );

  const handleManualRefresh = () => {
    setRefreshing(true);
    applyDashboardSnapshot(true);
  };

  useEffect(() => {
    const id = setTimeout(() => {
      applyDashboardSnapshot(false);
    }, 0);
    return () => clearTimeout(id);
  }, [applyDashboardSnapshot]);

  // Optional periodic auto-refresh from Admin Settings
  useEffect(() => {
    const sec = Number(prefs.dashboardAutoRefreshSec) || 0;
    if (!sec) return undefined;
    const id = setInterval(() => {
      applyDashboardSnapshot(false);
    }, sec * 1000);
    return () => clearInterval(id);
  }, [prefs.dashboardAutoRefreshSec, applyDashboardSnapshot]);

  // Keep lock countdowns accurate while unlock sessions exist
  useEffect(() => {
    const id = setInterval(() => {
      setLockSession(getJetonPrive());
      setTeachersLockSession(getJetonListeEnseignants());
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const pendingDemandes = useMemo(
    () =>
      demandes
        .filter((d) => d.statut === STATUT_DEM.ATTENTE)
        .sort((a, b) => String(b.envoyeLe).localeCompare(String(a.envoyeLe))),
    [demandes],
  );

  const pendingSoumissions = useMemo(
    () =>
      soumissions
        .filter((s) => s.statut === STATUT_SOUM.ATTENTE)
        .sort((a, b) => String(b.envoyeLe).localeCompare(String(a.envoyeLe))),
    [soumissions],
  );

  const totalPendingActions =
    pendingDemandes.length + pendingSoumissions.length;

  const teacherStats = useMemo(() => {
    const list = snapshot.teachers;
    const active = list.filter((t) => t.actif !== false).length;
    const tempPwd = list.filter(
      (t) => t.actif !== false && t.doitChangerMotDePasse,
    ).length;
    const withSpec = new Set(snapshot.specialties.map((s) => s.enseignantId))
      .size;
    return {
      total: list.length,
      active,
      disabled: list.length - active,
      tempPwd,
      withSpec,
    };
  }, [snapshot.teachers, snapshot.specialties]);

  const studentStats = useMemo(() => {
    const accounts = snapshot.studentUsers;
    const activeAccounts = accounts.filter((u) => u.actif !== false).length;
    const profiles = snapshot.etudiantProfiles;
    const approuve = profiles.filter(
      (p) => p.statutAcademique === "APPROUVE",
    ).length;
    const attente = profiles.filter(
      (p) => p.statutAcademique === "EN_ATTENTE",
    ).length;
    const refuse = profiles.filter(
      (p) => p.statutAcademique === "REFUSE",
    ).length;
    return {
      accountsTotal: accounts.length,
      activeAccounts,
      profilesTotal: snapshot.totalEtudiantProfiles,
      approuve,
      attente,
      refuse,
    };
  }, [
    snapshot.studentUsers,
    snapshot.etudiantProfiles,
    snapshot.totalEtudiantProfiles,
  ]);

  const filiereBreakdown = useMemo(() => {
    const subjects =
      levelFilter === "ALL"
        ? snapshot.matieres
        : snapshot.matieres.filter((m) => m.niveau === levelFilter);

    const profiles =
      levelFilter === "ALL"
        ? snapshot.etudiantProfiles
        : snapshot.etudiantProfiles.filter((e) => e.niveau === levelFilter);

    const relevantFilieres =
      levelFilter === "ALL"
        ? FILIERES
        : FILIERES.filter((f) => f.niveaux.includes(levelFilter));

    const rows = relevantFilieres.map((f) => {
      const matList = subjects.filter((m) => m.filiere === f.id);
      const coefSum = matList.reduce(
        (sum, m) => sum + (Number(m.coefficient) || 0),
        0,
      );
      const studCount = profiles.filter((e) => e.filiere === f.id).length;
      return {
        id: f.id,
        short: f.short,
        nom: f.nom,
        subjects: matList.length,
        coefSum: Math.round(coefSum * 100) / 100,
        students: studCount,
      };
    });

    const maxSubjects = Math.max(1, ...rows.map((r) => r.subjects));
    return { rows, maxSubjects, filteredSubjectTotal: subjects.length };
  }, [snapshot.matieres, snapshot.etudiantProfiles, levelFilter]);

  const actionQueue = useMemo(() => {
    const reqItems = pendingDemandes.map((d) => ({
      id: `dem-${d.id}`,
      type: "Demande étudiant",
      tone: "orange",
      title: `${d.nomComplet || "Étudiant"} · ${[d.niveau, d.section, d.groupe].filter(Boolean).join(" / ")}`,
      meta: `Envoyée le ${formatDateTimeShort(d.envoyeLe)}`,
      to: "/admin/demandes",
      cta: "Traiter",
      sortKey: d.envoyeLe || "",
    }));

    const gradeItems = pendingSoumissions.map((s) => ({
      id: `soum-${s.id}`,
      type: "Relevé de notes",
      tone: "indigo",
      title: `${s.classe} · ${s.matiere}`,
      meta: `${s.enseignant || "Enseignant"} · Coef. ${s.coef} · ${formatDateTimeShort(s.envoyeLe)}`,
      to: "/admin/validations",
      cta: "Valider",
      sortKey: s.envoyeLe || "",
    }));

    return [...reqItems, ...gradeItems].sort((a, b) =>
      String(b.sortKey).localeCompare(String(a.sortKey)),
    );
  }, [pendingDemandes, pendingSoumissions]);

  const serviceRows = useMemo(
    () => [
      {
        key: "auth",
        name: "Authentification",
        port: "3002",
        detail: `${teacherStats.total + studentStats.accountsTotal} comptes`,
        ...snapshot.services.auth,
      },
      {
        key: "matiere",
        name: "Matières",
        port: "3004",
        detail: `${snapshot.totalMatieres} matières`,
        ...snapshot.services.matiere,
      },
      {
        key: "notes",
        name: "Notes & Évaluations",
        port: "3005",
        detail: `${snapshot.totalEvaluations} évaluations`,
        ...snapshot.services.notes,
      },
      {
        key: "etudiants",
        name: "Étudiants",
        port: "3006",
        detail: `${studentStats.profilesTotal} dossiers`,
        ...snapshot.services.etudiants,
      },
    ],
    [
      snapshot.services,
      snapshot.totalMatieres,
      snapshot.totalEvaluations,
      teacherStats.total,
      studentStats.accountsTotal,
      studentStats.profilesTotal,
    ],
  );

  const onlineServicesCount = serviceRows.filter((s) => s.ok).length;

  const recentTeachers = useMemo(
    () =>
      [...snapshot.teachers]
        .sort(
          (a, b) =>
            (Number(b.dateCreation) || 0) - (Number(a.dateCreation) || 0),
        )
        .slice(0, 8),
    [snapshot.teachers],
  );

  const recentEvaluations = useMemo(
    () => snapshot.evaluations.slice(0, 8),
    [snapshot.evaluations],
  );

  const lockMsLeft = lockSession ? Math.max(0, lockSession.expireMs - nowMs) : 0;
  const teachersLockMsLeft = teachersLockSession
    ? Math.max(0, teachersLockSession.expireMs - nowMs)
    : 0;

  return (
    <div className="adm-dash">
      <AdminHeader onLogout={onLogout} />

      <main id="admin-main" tabIndex={-1} className="adm-dash-main">
        <div className="adm-dash-hero">
          <div className="adm-dash-hero-copy">
            <h1 className="adm-dash-title">
              Bonjour {adminName},{" "}
              <span className="adm-dash-chip">
                {totalPendingActions > 0
                  ? `${totalPendingActions} ${totalPendingActions > 1 ? "actions" : "action"} en attente`
                  : "Tout est à jour"}
              </span>
            </h1>
            <p className="adm-dash-sub">
              Vue d&apos;ensemble en direct de la scolarité : enseignants,
              dossiers étudiants, matières et validations.
            </p>
          </div>

          <div className="adm-dash-hero-actions">
            {lastSync && (
              <span className="adm-dash-sync">
                Synchro : {formatDateTimeShort(lastSync)}
              </span>
            )}
            <button
              type="button"
              className="adm-dash-btn-secondary"
              onClick={handleManualRefresh}
              disabled={refreshing || loading}
            >
              {refreshing ? "Actualisation…" : "Actualiser"}
            </button>
            <Link to="/admin/parametres" className="adm-dash-btn-primary">
              Paramètres
            </Link>
          </div>
        </div>

        <p className="visually-hidden" role="status" aria-live="polite">
          {statusAnnouncement}
        </p>

        {/* KPI Cards */}
        <section aria-label="Indicateurs clés" className="adm-dash-kpi-grid">
          <article className="adm-dash-card adm-kpi">
            <header className="adm-kpi-head">
              <span className="adm-kpi-label">Enseignants</span>
              <span
                className={`adm-kpi-badge ${teachersLockSession ? "ok" : "neutral"}`}
              >
                {teachersLockSession
                  ? `Déverrouillé · ${formatLockCountdown(teachersLockMsLeft)}`
                  : "Liste verrouillée"}
              </span>
            </header>
            <p className="adm-kpi-value">
              {loading ? "…" : teacherStats.total}
            </p>
            <p className="adm-kpi-meta">
              {teacherStats.active} actifs · {teacherStats.withSpec} avec
              spécialités
              {teacherStats.tempPwd > 0
                ? ` · ${teacherStats.tempPwd} MDP temp.`
                : ""}
            </p>
            <footer className="adm-kpi-foot">
              <Link to="/admin/enseignants" className="adm-dash-link">
                Gérer les enseignants →
              </Link>
            </footer>
          </article>

          <article className="adm-dash-card adm-kpi">
            <header className="adm-kpi-head">
              <span className="adm-kpi-label">Étudiants</span>
              <span
                className={`adm-kpi-badge ${lockSession ? "ok" : "neutral"}`}
              >
                {lockSession
                  ? `Déverrouillé · ${formatLockCountdown(lockMsLeft)}`
                  : "Liste verrouillée"}
              </span>
            </header>
            <p className="adm-kpi-value">
              {loading ? "…" : studentStats.accountsTotal}
            </p>
            <p className="adm-kpi-meta">
              {studentStats.profilesTotal} dossiers · {studentStats.approuve}{" "}
              approuvés · {studentStats.attente} en attente
            </p>
            <footer className="adm-kpi-foot">
              <Link to="/admin/demandes" className="adm-dash-link">
                Voir l&apos;espace étudiants →
              </Link>
            </footer>
          </article>

          <article className="adm-dash-card adm-kpi">
            <header className="adm-kpi-head">
              <span className="adm-kpi-label">Matières &amp; Coef.</span>
              <span className="adm-kpi-badge orange">Port 3004</span>
            </header>
            <p className="adm-kpi-value">
              {loading ? "…" : snapshot.totalMatieres}
            </p>
            <p className="adm-kpi-meta">
              Somme des coefficients :{" "}
              <strong>{snapshot.totalCoefficients}</strong>
            </p>
            <footer className="adm-kpi-foot">
              <Link to="/admin/matieres" className="adm-dash-link">
                Gérer les matières →
              </Link>
            </footer>
          </article>

          <article className="adm-dash-card adm-kpi">
            <header className="adm-kpi-head">
              <span className="adm-kpi-label">Évaluations &amp; Notes</span>
              <span
                className={`adm-kpi-badge ${pendingSoumissions.length > 0 ? "orange" : "ok"}`}
              >
                {pendingSoumissions.length} relevé
                {pendingSoumissions.length > 1 ? "s" : ""} à valider
              </span>
            </header>
            <p className="adm-kpi-value">
              {loading ? "…" : snapshot.totalEvaluations}
            </p>
            <p className="adm-kpi-meta">
              {pendingDemandes.length} demande
              {pendingDemandes.length > 1 ? "s" : ""} universitaire
              {pendingDemandes.length > 1 ? "s" : ""} en attente
            </p>
            <footer className="adm-kpi-foot">
              <Link to="/admin/validations" className="adm-dash-link">
                Ouvrir les validations →
              </Link>
            </footer>
          </article>
        </section>

        {/* Two-column Workbench: Breakdown + Action Queue */}
        <div className="adm-dash-workbench">
          <section
            className="adm-dash-card"
            aria-labelledby={`brk-title-${uid}`}
          >
            <div className="adm-dash-card-head">
              <div>
                <h2 id={`brk-title-${uid}`}>Répartition par filière</h2>
                <p className="adm-dash-card-sub">
                  {filiereBreakdown.filteredSubjectTotal} matière
                  {filiereBreakdown.filteredSubjectTotal > 1 ? "s" : ""}{" "}
                  répertoriée
                  {filiereBreakdown.filteredSubjectTotal > 1 ? "s" : ""} sur{" "}
                  {levelFilter === "ALL"
                    ? "tous les niveaux"
                    : niveauLabel(levelFilter)}
                  .
                </p>
              </div>
            </div>

            <fieldset className="adm-dash-pills" aria-labelledby={filterLegendId}>
              <legend id={filterLegendId} className="visually-hidden">
                Filtrer la répartition par niveau
              </legend>
              {[
                { id: "ALL", label: "Tous" },
                ...NIVEAUX,
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={`adm-dash-pill-opt${levelFilter === opt.id ? " on" : ""}`}
                >
                  <input
                    type="radio"
                    name="dash-level"
                    value={opt.id}
                    checked={levelFilter === opt.id}
                    onChange={() => setLevelFilter(opt.id)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </fieldset>

            <ul className="adm-dash-bars">
              {filiereBreakdown.rows.map((row) => {
                const pct = Math.round(
                  (row.subjects / filiereBreakdown.maxSubjects) * 100,
                );
                return (
                  <li key={row.id} className="adm-dash-bar-row">
                    <div className="adm-dash-bar-meta">
                      <strong>{row.short}</strong>
                      <span>
                        {row.subjects} mat. · coef. {row.coefSum} ·{" "}
                        {row.students} dossiers
                      </span>
                    </div>
                    <div className="adm-dash-bar-track" aria-hidden="true">
                      <span
                        className="adm-dash-bar-fill"
                        style={{ width: `${row.subjects ? Math.max(8, pct) : 0}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section
            className="adm-dash-card"
            aria-labelledby={`queue-title-${uid}`}
          >
            <div className="adm-dash-card-head">
              <div>
                <h2 id={`queue-title-${uid}`}>À traiter maintenant</h2>
                <p className="adm-dash-card-sub">
                  Demandes universitaires et relevés de notes soumis par les
                  enseignants.
                </p>
              </div>
              <span className="adm-dash-count">{actionQueue.length}</span>
            </div>

            {actionQueue.length === 0 ? (
              <div className="adm-dash-empty-box">
                <p>Aucune demande ni aucun relevé en attente de validation.</p>
                <div className="adm-dash-empty-links">
                  <Link to="/admin/demandes" className="adm-dash-btn-secondary">
                    Espace étudiants
                  </Link>
                  <Link
                    to="/admin/validations"
                    className="adm-dash-btn-secondary"
                  >
                    Relevés de notes
                  </Link>
                </div>
              </div>
            ) : (
              <ul className="adm-dash-queue">
                {actionQueue.slice(0, 6).map((item) => (
                  <li key={item.id} className="adm-dash-queue-item">
                    <div className="adm-dash-queue-info">
                      <span className={`adm-dash-tag ${item.tone}`}>
                        {item.type}
                      </span>
                      <strong>{item.title}</strong>
                      <small>{item.meta}</small>
                    </div>
                    <Link to={item.to} className="adm-dash-btn-secondary sm">
                      {item.cta}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Bottom row: Responsive Activity Table + Microservices Health */}
        <div className="adm-dash-bottom">
          <section
            className="adm-dash-card"
            aria-labelledby={tableTitleId}
          >
            <div className="adm-dash-card-head">
              <div>
                <h2 id={tableTitleId}>Activité récente</h2>
                <p className="adm-dash-card-sub">
                  {tableView === "evaluations"
                    ? "Dernières évaluations enregistrées dans le service notes."
                    : "Derniers comptes enseignants créés sur le portail."}
                </p>
              </div>

              <fieldset className="adm-dash-pills compact">
                <legend className="visually-hidden">Source du tableau</legend>
                <label
                  className={`adm-dash-pill-opt${tableView === "evaluations" ? " on" : ""}`}
                >
                  <input
                    type="radio"
                    name="dash-table-view"
                    value="evaluations"
                    checked={tableView === "evaluations"}
                    onChange={() => setTableView("evaluations")}
                  />
                  <span>Évaluations ({recentEvaluations.length})</span>
                </label>
                <label
                  className={`adm-dash-pill-opt${tableView === "enseignants" ? " on" : ""}`}
                >
                  <input
                    type="radio"
                    name="dash-table-view"
                    value="enseignants"
                    checked={tableView === "enseignants"}
                    onChange={() => setTableView("enseignants")}
                  />
                  <span>
                    Enseignants (
                    {teachersLockSession ? recentTeachers.length : "🔒"})
                  </span>
                </label>
              </fieldset>
            </div>

            {tableView === "evaluations" ? (
              recentEvaluations.length === 0 ? (
                <p className="adm-dash-empty-text">
                  Aucune évaluation enregistrée pour le moment.
                </p>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Tableau des évaluations récentes"
                  className="adm-dash-table-wrap"
                >
                  <table className="adm-dash-table evals">
                    <caption className="visually-hidden">
                      Évaluations récentes par classe, type et date
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Titre</th>
                        <th scope="col">Type</th>
                        <th scope="col">Classe</th>
                        <th scope="col">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentEvaluations.map((ev) => (
                        <tr key={ev.id}>
                          <th scope="row">{ev.titre}</th>
                          <td>
                            <span className="adm-dash-tag indigo">
                              {TYPE_EVAL_LABELS[ev.typeEvaluation] ||
                                ev.typeEvaluation}
                            </span>
                          </td>
                          <td>
                            {[
                              ev.niveau && `Niv.${ev.niveau}`,
                              filiereLabel(ev.filiere),
                              ev.groupe,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </td>
                          <td>{formatDateShort(ev.dateEvaluation)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : !teachersLockSession ? (
              <div className="adm-dash-empty-box">
                <p>
                  🔒 La liste des enseignants est verrouillée par mot de passe.
                </p>
                <div className="adm-dash-empty-links">
                  <Link to="/admin/enseignants" className="adm-dash-btn-secondary">
                    Déverrouiller sur Enseignants
                  </Link>
                </div>
              </div>
            ) : recentTeachers.length === 0 ? (
              <p className="adm-dash-empty-text">
                Aucun compte enseignant trouvé.
              </p>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-label="Tableau des derniers enseignants"
                className="adm-dash-table-wrap"
              >
                <table className="adm-dash-table teachers">
                  <caption className="visually-hidden">
                    Derniers comptes enseignants avec département et statut
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Enseignant</th>
                      <th scope="col">Département</th>
                      <th scope="col">Statut</th>
                      <th scope="col">Créé le</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentTeachers.map((t) => {
                      const stateLabel = !t.actif
                        ? "Désactivé"
                        : t.doitChangerMotDePasse
                          ? "MDP temporaire"
                          : "Actif";
                      const stateTone = !t.actif
                        ? "ko"
                        : t.doitChangerMotDePasse
                          ? "orange"
                          : "ok";
                      return (
                        <tr key={t.idUtilisateur}>
                          <th scope="row">{t.nomAffiche}</th>
                          <td>{t.departement || "Non précisé"}</td>
                          <td>
                            <span className={`adm-dash-tag ${stateTone}`}>
                              {stateLabel}
                            </span>
                          </td>
                          <td>{formatDateShort(t.dateCreation)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section
            className="adm-dash-card"
            aria-labelledby={`svc-title-${uid}`}
          >
            <div className="adm-dash-card-head">
              <div>
                <h2 id={`svc-title-${uid}`}>Services SOA</h2>
                <p className="adm-dash-card-sub">
                  {onlineServicesCount}/{serviceRows.length} services en ligne
                </p>
              </div>
            </div>

            <ul className="adm-dash-services">
              {serviceRows.map((svc) => (
                <li key={svc.key} className="adm-dash-svc-row">
                  <div className="adm-dash-svc-main">
                    <span
                      className={`adm-dash-dot ${svc.ok ? "ok" : "ko"}`}
                      aria-hidden="true"
                    />
                    <div>
                      <strong>{svc.name}</strong>
                      <small>
                        Port {svc.port} ·{" "}
                        {svc.ok ? svc.detail : svc.error}
                      </small>
                    </div>
                  </div>
                  <span className={`adm-dash-tag ${svc.ok ? "ok" : "ko"}`}>
                    {svc.ok ? `${svc.ms} ms` : "Hors ligne"}
                  </span>
                </li>
              ))}
            </ul>

            <div className="adm-dash-shortcuts">
              <h3>Raccourcis</h3>
              <div className="adm-dash-shortcut-grid">
                <Link to="/admin/enseignants" className="adm-dash-shortcut">
                  + Nouvel enseignant
                </Link>
                <Link to="/admin/matieres" className="adm-dash-shortcut">
                  Gérer les matières
                </Link>
                <Link to="/admin/demandes" className="adm-dash-shortcut">
                  Liste des étudiants
                </Link>
                <Link to="/admin/parametres" className="adm-dash-shortcut">
                  Paramètres &amp; sécurité
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
