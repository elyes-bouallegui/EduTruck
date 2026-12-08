import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { FILIERES, NIVEAUX } from "../../composants/donnees";
import { Search } from "../../composants/icones";
import {
  deverrouillerDonneesPrivees,
  getJetonPrive,
  listerUtilisateurs,
  verrouillerDonneesPrivees,
} from "../../clientEsb";
import { listerEtudiantsAdmin, traiterProfil } from "../../clientEtudiants";
import {
  STATUT,
  refuserDemande,
  synchroniserDemandeServeur,
  useDemandes,
  validerDemande,
} from "../Etudiant/utils/demandesUniversite";
import { useAdminNotifications } from "./notificationsAdmin";
import { useAdminPrefs } from "./stockagePrefsAdmin";
import {
  ListLockedBox,
  ListLockToolbar,
  ListUnlockDialog,
} from "./VerrouillageListePrivee";
import {
  formatLockCountdown,
  useListUnlockSession,
} from "./sessionDeverrouillageListe";
import "./ListeEtudiantsPrivee.css";

const UNIFIED_STATUS = {
  EN_ATTENTE: { label: "En attente", cls: "wait", rank: 0 },
  APPROUVE: { label: "Approuvé", cls: "ok", rank: 1 },
  REFUSE: { label: "Refusé", cls: "ko", rank: 2 },
  NON_RENSEIGNE: { label: "Profil incomplet", cls: "neutral", rank: 3 },
};

const LOCAL_TO_UNIFIED = {
  [STATUT.ATTENTE]: "EN_ATTENTE",
  [STATUT.VALIDE]: "APPROUVE",
  [STATUT.REFUSE]: "REFUSE",
};

const normEmail = (v) => String(v || "").trim().toLowerCase();

const formatFiliere = (code) => {
  if (!code) return "—";
  return FILIERES.find((f) => f.id === code)?.short || code;
};

const filiereFullName = (code) =>
  FILIERES.find((f) => f.id === code)?.nom || "";

const formatNiveau = (id) => {
  if (!id) return "—";
  return NIVEAUX.find((n) => n.id === id)?.label || id;
};

const resolveSection = ({ specialite, section, filiere }) =>
  specialite || (section && section !== filiere ? section : "") || "—";

const formatClassSummary = (s) =>
  [
    formatNiveau(s.niveau),
    formatFiliere(s.filiere),
    resolveSection(s),
    s.groupe,
  ]
    .filter((v) => v && v !== "—")
    .join(" · ") || "sa classe";

const formatBirthDate = (iso) => {
  if (!iso) return "—";
  const parts = String(iso).split("-");
  return parts.length === 3 ? parts.reverse().join("/") : iso;
};

const formatDateTimeFr = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDateShortFr = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

async function fetchAllEtudiantsAdmin() {
  const first = await listerEtudiantsAdmin({
    page: 1,
    limit: 100,
    inclureInactifs: true,
    masquerPrive: false,
  });
  const all = [...first.etudiants];
  const totalPages = Math.min(Number(first.totalPages) || 1, 10);
  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        listerEtudiantsAdmin({
          page: i + 2,
          limit: 100,
          inclureInactifs: true,
          masquerPrive: false,
        }),
      ),
    );
    for (const pageRes of rest) {
      all.push(...pageRes.etudiants);
    }
  }
  return all;
}

export default function EtudiantsPrivateList() {
  const uid = useId().replace(/:/g, "");
  const listTitleId = `etudiants-title-${uid}`;
  const rejectTitleId = `refus-title-${uid}`;
  const rejectReasonId = `refus-motif-${uid}`;
  const rejectErrId = `refus-err-${uid}`;

  const demandes = useDemandes();
  const { pushNotification } = useAdminNotifications();
  const prefs = useAdminPrefs();

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(() => Boolean(getJetonPrive()));
  const [error, setError] = useState("");
  const [actionInfo, setActionInfo] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedKey, setExpandedKey] = useState(null);
  const [busyKey, setBusyKey] = useState(null);

  const [refus, setRefus] = useState(null);
  const [motif, setMotif] = useState("");
  const [refusError, setRefusError] = useState("");
  const [refusSubmitting, setRefusSubmitting] = useState(false);

  const rejectDialogRef = useRef(null);
  const rejectTextareaRef = useRef(null);

  const handleLocked = useCallback(() => {
    if (rejectDialogRef.current?.open) {
      rejectDialogRef.current.close();
    }
    setStudents([]);
    setLoading(false);
    setError("");
    setActionInfo("");
    setExpandedKey(null);
    setRefus(null);
    setMotif("");
    setRefusError("");
  }, []);

  const handleUnlocked = useCallback(() => {
    setLoading(true);
  }, []);

  const lockState = useListUnlockSession({
    getSession: getJetonPrive,
    unlock: deverrouillerDonneesPrivees,
    lock: verrouillerDonneesPrivees,
    unlockedMessage: "Liste des étudiants déverrouillée pour 2 heures.",
    lockedMessage: "La liste des étudiants a été verrouillée.",
    expiredMessage:
      "La session de consultation (2 heures) a expiré. Saisissez à nouveau votre mot de passe pour voir la liste des étudiants.",
    onUnlocked: handleUnlocked,
    onLocked: handleLocked,
  });

  // Fetch students ONLY while unlocked for 2 hours
  useEffect(() => {
    if (
      !lockState.unlockSession ||
      Date.now() >= lockState.unlockSession.expireMs
    ) {
      return undefined;
    }

    let cancelled = false;
    (async () => {
      try {
        const [authRes, academicRes] = await Promise.allSettled([
          listerUtilisateurs("etudiant"),
          fetchAllEtudiantsAdmin(),
        ]);
        if (cancelled) return;

        const authUsers = authRes.status === "fulfilled" ? authRes.value : [];
        const academicRows =
          academicRes.status === "fulfilled" ? academicRes.value : [];

        if (authRes.status === "rejected" && academicRes.status === "rejected") {
          throw new Error(
            authRes.reason?.message ||
              academicRes.reason?.message ||
              "Impossible de charger la liste des étudiants.",
          );
        }

        const byId = new Map();
        for (const u of authUsers) {
          const id = Number(u.idUtilisateur);
          byId.set(id, {
            idUtilisateur: id,
            hasBackendDossier: false,
            nomAffiche: u.nomAffiche || `Étudiant #${id}`,
            nomUtilisateur: u.nomUtilisateur || "",
            email: u.email || "",
            telephone: u.telephone || "",
            actif: u.actif !== false && u.actif !== "false",
            numeroEtudiant: "",
            cin: "",
            dateNaissance: "",
            etablissement: "",
            anneeUniversitaire: "",
            niveau: "",
            filiere: "",
            specialite: "",
            groupe: "",
            statutAcademique: "NON_RENSEIGNE",
            motifRefus: "",
            updatedAt: "",
          });
        }

        for (const e of academicRows) {
          const id = Number(e.idUtilisateur);
          const existing = byId.get(id) || {
            idUtilisateur: id,
            nomAffiche: `Étudiant #${id}`,
            nomUtilisateur: "",
            email: "",
            telephone: "",
            actif: e.actif,
          };
          byId.set(id, {
            ...existing,
            hasBackendDossier: true,
            numeroEtudiant: e.numeroEtudiant || "",
            cin: e.cin || "",
            dateNaissance: e.dateNaissance || "",
            etablissement: e.etablissement || "",
            anneeUniversitaire: e.anneeUniversitaire || "",
            niveau: e.niveau || "",
            filiere: e.filiere || "",
            specialite: e.specialite || "",
            groupe: e.groupe || "",
            statutAcademique: e.statutAcademique || "NON_RENSEIGNE",
            motifRefus: e.motifRefus || "",
            updatedAt: e.updatedAt || "",
            actif: existing.actif && e.actif,
          });
        }

        setStudents(
          [...byId.values()].sort((a, b) => a.idUtilisateur - b.idUtilisateur),
        );

        const warnings = [];
        if (authRes.status === "rejected") warnings.push(authRes.reason?.message);
        if (academicRes.status === "rejected")
          warnings.push(academicRes.reason?.message);
        setError(warnings.filter(Boolean).join(" · "));
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "Erreur lors du chargement des étudiants.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [lockState.unlockSession]);

  // Open native rejection <dialog> and provide light-dismiss fallback when closedby is absent
  useEffect(() => {
    const dialog = rejectDialogRef.current;
    if (!refus || !dialog) return undefined;

    if (!dialog.open) {
      dialog.showModal();
    }
    rejectTextareaRef.current?.focus();

    if ("closedBy" in HTMLDialogElement.prototype) return undefined;

    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [refus]);

  const handleRejectDialogClose = useCallback(() => {
    const dialog = rejectDialogRef.current;
    if (dialog && dialog.returnValue) {
      dialog.returnValue = "";
    }
    setRefus(null);
    setMotif("");
    setRefusError("");
    setRefusSubmitting(false);
  }, []);

  const unifiedStudents = useMemo(() => {
    const matchedDemandeIds = new Set();

    const findDemande = (s) => {
      const sMail = normEmail(s.email);
      const found = demandes.find(
        (d) =>
          (d.idUtilisateur && Number(d.idUtilisateur) === s.idUtilisateur) ||
          (sMail && normEmail(d.email) === sMail),
      );
      if (found) matchedDemandeIds.add(found.id);
      return found || null;
    };

    const merged = students.map((s) => {
      const d = findDemande(s);
      const hasBackendDecision =
        s.hasBackendDossier &&
        s.statutAcademique &&
        s.statutAcademique !== "NON_RENSEIGNE";

      const statutUnifie = hasBackendDecision
        ? s.statutAcademique
        : (d?.statut && LOCAL_TO_UNIFIED[d.statut]) || "NON_RENSEIGNE";

      const filiere = s.filiere || d?.filiere || "";
      const specialite = s.specialite || d?.specialite || "";
      const section = d?.section || "";

      return {
        key: `u-${s.idUtilisateur}`,
        idUtilisateur: s.idUtilisateur,
        hasBackendDossier: s.hasBackendDossier,
        demandeId: d?.id || null,
        nomAffiche: s.nomAffiche || d?.nomComplet || `Étudiant #${s.idUtilisateur}`,
        nomUtilisateur: s.nomUtilisateur || "",
        email: s.email || d?.email || "",
        telephone: s.telephone || "",
        actif: s.actif,
        numeroEtudiant: s.numeroEtudiant || d?.numeroInscription || "",
        cin: s.cin || d?.cin || "",
        dateNaissance: s.dateNaissance || d?.dateNaissance || "",
        etablissement: s.etablissement || d?.etablissement || "",
        anneeUniversitaire: s.anneeUniversitaire || d?.anneeUniversitaire || "",
        niveau: s.niveau || d?.niveau || "",
        filiere,
        specialite,
        section,
        groupe: s.groupe || d?.groupe || "",
        statutUnifie,
        motifRefus:
          statutUnifie === "REFUSE" ? s.motifRefus || d?.motif || "" : "",
        envoyeLe: d?.envoyeLe || s.updatedAt || "",
        traiteLe:
          d?.traiteLe ||
          (statutUnifie === "APPROUVE" || statutUnifie === "REFUSE"
            ? s.updatedAt
            : ""),
      };
    });

    for (const d of demandes) {
      if (matchedDemandeIds.has(d.id)) continue;
      const statutUnifie = LOCAL_TO_UNIFIED[d.statut] || "NON_RENSEIGNE";
      merged.push({
        key: `dem-${d.id}`,
        idUtilisateur: d.idUtilisateur ? Number(d.idUtilisateur) : null,
        hasBackendDossier: false,
        demandeId: d.id,
        nomAffiche: d.nomComplet || d.email || "Étudiant",
        nomUtilisateur: "",
        email: d.email || "",
        telephone: "",
        actif: true,
        numeroEtudiant: d.numeroInscription || "",
        cin: d.cin || "",
        dateNaissance: d.dateNaissance || "",
        etablissement: d.etablissement || "",
        anneeUniversitaire: d.anneeUniversitaire || "",
        niveau: d.niveau || "",
        filiere: d.filiere || "",
        specialite: d.specialite || "",
        section: d.section || "",
        groupe: d.groupe || "",
        statutUnifie,
        motifRefus: statutUnifie === "REFUSE" ? d.motif || "" : "",
        envoyeLe: d.envoyeLe || "",
        traiteLe: d.traiteLe || "",
      });
    }

    return merged.sort((a, b) => {
      const rankDiff =
        (UNIFIED_STATUS[a.statutUnifie]?.rank ?? 9) -
        (UNIFIED_STATUS[b.statutUnifie]?.rank ?? 9);
      if (rankDiff !== 0) return rankDiff;
      if (a.statutUnifie === "EN_ATTENTE") {
        return String(b.envoyeLe || "").localeCompare(String(a.envoyeLe || ""));
      }
      return (
        (a.idUtilisateur ?? Number.MAX_SAFE_INTEGER) -
        (b.idUtilisateur ?? Number.MAX_SAFE_INTEGER)
      );
    });
  }, [students, demandes]);

  const statusCounts = useMemo(() => {
    const counts = {
      all: unifiedStudents.length,
      EN_ATTENTE: 0,
      APPROUVE: 0,
      REFUSE: 0,
      NON_RENSEIGNE: 0,
      inactive: 0,
    };
    for (const s of unifiedStudents) {
      if (Object.hasOwn(counts, s.statutUnifie)) {
        counts[s.statutUnifie] += 1;
      }
      if (!s.actif) counts.inactive += 1;
    }
    return counts;
  }, [unifiedStudents]);

  const filterTabs = useMemo(() => {
    const tabs = [
      { id: "all", label: "Tous", count: statusCounts.all },
      { id: "EN_ATTENTE", label: "En attente", count: statusCounts.EN_ATTENTE },
      { id: "APPROUVE", label: "Approuvés", count: statusCounts.APPROUVE },
      { id: "REFUSE", label: "Refusés", count: statusCounts.REFUSE },
      {
        id: "NON_RENSEIGNE",
        label: "Profil incomplet",
        count: statusCounts.NON_RENSEIGNE,
      },
    ];
    if (statusCounts.inactive > 0 || statusFilter === "inactive") {
      tabs.push({
        id: "inactive",
        label: "Désactivés",
        count: statusCounts.inactive,
      });
    }
    return tabs;
  }, [statusCounts, statusFilter]);

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return unifiedStudents.filter((s) => {
      if (statusFilter === "active" && !s.actif) return false;
      if (statusFilter === "inactive" && s.actif) return false;
      if (
        ["EN_ATTENTE", "APPROUVE", "REFUSE", "NON_RENSEIGNE"].includes(
          statusFilter,
        ) &&
        s.statutUnifie !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return [
        s.nomAffiche,
        s.nomUtilisateur,
        s.email,
        s.telephone,
        s.cin,
        s.numeroEtudiant,
        s.etablissement,
        s.idUtilisateur,
        s.niveau,
        formatNiveau(s.niveau),
        s.filiere,
        formatFiliere(s.filiere),
        s.specialite,
        s.section,
        s.groupe,
        s.statutUnifie,
        UNIFIED_STATUS[s.statutUnifie]?.label,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [unifiedStudents, query, statusFilter]);

  const syncLocalDecision = useCallback((row, localStatut, motifText = "") => {
    if (row.demandeId) {
      if (localStatut === STATUT.VALIDE) {
        validerDemande(row.demandeId);
      } else {
        refuserDemande(row.demandeId, motifText);
      }
      return;
    }

    if (row.email || row.idUtilisateur) {
      synchroniserDemandeServeur({
        idUtilisateur: row.idUtilisateur || undefined,
        email: row.email,
        nomComplet: row.nomAffiche,
        etablissement: row.etablissement,
        numeroInscription: row.numeroEtudiant,
        cin: row.cin,
        dateNaissance: row.dateNaissance,
        niveau: row.niveau,
        section: row.section || row.filiere,
        filiere: row.filiere,
        specialite: row.specialite,
        groupe: row.groupe,
        anneeUniversitaire: row.anneeUniversitaire,
        statut: localStatut,
        motif: motifText,
        envoyeLe: row.envoyeLe || new Date().toISOString(),
        traiteLe: new Date().toISOString(),
      });
    }
  }, []);

  const applyBackendDecisionToState = useCallback(
    (idUtilisateur, decision, motifText, updatedEtudiant) => {
      setStudents((prev) =>
        prev.map((item) =>
          item.idUtilisateur === idUtilisateur
            ? {
                ...item,
                statutAcademique: updatedEtudiant?.statutAcademique || decision,
                motifRefus:
                  decision === "REFUSE"
                    ? updatedEtudiant?.motifRefus || motifText
                    : "",
                groupe: updatedEtudiant?.groupe || item.groupe,
                updatedAt:
                  updatedEtudiant?.updatedAt || new Date().toISOString(),
              }
            : item,
        ),
      );
    },
    [],
  );

  const valider = async (row) => {
    const summary = formatClassSummary(row);
    if (
      prefs.confirmBeforeAction &&
      !window.confirm(
        `Valider la demande de ${row.nomAffiche} ?\nIl sera rattaché à ${summary}.`,
      )
    ) {
      return;
    }

    setBusyKey(row.key);
    setError("");
    let localOnlyNote = "";

    try {
      let updatedEtudiant = null;
      if (row.idUtilisateur) {
        try {
          const res = await traiterProfil({
            idUtilisateur: row.idUtilisateur,
            decision: "APPROUVE",
          });
          updatedEtudiant = res?.etudiant || null;
          applyBackendDecisionToState(
            row.idUtilisateur,
            "APPROUVE",
            "",
            updatedEtudiant,
          );
        } catch (err) {
          if (!row.hasBackendDossier || err?.code === "INTROUVABLE") {
            localOnlyNote = `Validation enregistrée localement (service étudiants : ${err?.message || "non synchronisé"}).`;
          } else {
            throw err;
          }
        }
      }

      syncLocalDecision(
        {
          ...row,
          groupe: updatedEtudiant?.groupe || row.groupe,
        },
        STATUT.VALIDE,
        "",
      );
      pushNotification(
        "Demande validée",
        `${row.nomAffiche} rattaché à ${summary}.`,
      );
      setActionInfo(
        localOnlyNote || `${row.nomAffiche} est rattaché à ${summary}.`,
      );
    } catch (err) {
      setError(err?.message || "Impossible de valider cette demande.");
    } finally {
      setBusyKey(null);
    }
  };

  const openRefus = (row) => {
    setRefus(row);
    setMotif("");
    setRefusError("");
  };

  const confirmerRefus = async (e) => {
    e.preventDefault();
    if (!refus) return;

    const cleanMotif = motif.trim();
    if (cleanMotif.length < 5) {
      setRefusError("Indiquez un motif (5 caractères minimum).");
      rejectTextareaRef.current?.focus();
      return;
    }

    setRefusSubmitting(true);
    setRefusError("");
    let localOnlyNote = "";

    try {
      let updatedEtudiant = null;
      if (refus.idUtilisateur) {
        try {
          const res = await traiterProfil({
            idUtilisateur: refus.idUtilisateur,
            decision: "REFUSE",
            motifRefus: cleanMotif,
          });
          updatedEtudiant = res?.etudiant || null;
          applyBackendDecisionToState(
            refus.idUtilisateur,
            "REFUSE",
            cleanMotif,
            updatedEtudiant,
          );
        } catch (err) {
          if (!refus.hasBackendDossier || err?.code === "INTROUVABLE") {
            localOnlyNote = `Refus enregistré localement (service étudiants : ${err?.message || "non synchronisé"}).`;
          } else {
            throw err;
          }
        }
      }

      syncLocalDecision(refus, STATUT.REFUSE, cleanMotif);
      pushNotification(
        "Demande refusée",
        `Demande de ${refus.nomAffiche} refusée.`,
      );
      setActionInfo(
        localOnlyNote ||
          `Demande de ${refus.nomAffiche} refusée. L'étudiant verra le motif.`,
      );
      rejectDialogRef.current?.close();
    } catch (err) {
      setRefusError(err?.message || "Impossible de refuser cette demande.");
      setRefusSubmitting(false);
    }
  };

  return (
    <section className="dem-card etu-card" aria-labelledby={listTitleId}>
      <div className="dem-card-head">
        <div className="dem-card-title">
          <h2 id={listTitleId}>Étudiants</h2>
          <span className="dem-count">
            {lockState.isUnlocked ? filteredStudents.length : "🔒"}
          </span>
        </div>

        <ListLockToolbar
          isUnlocked={lockState.isUnlocked}
          msRemaining={lockState.msRemaining}
          onUnlock={lockState.openUnlockDialog}
          onLock={lockState.lockNow}
        />
      </div>

      {lockState.expiringSoon && (
        <p className="dem-info etu-notice" role="status">
          Attention : la session de consultation expire dans{" "}
          <strong>{formatLockCountdown(lockState.msRemaining)}</strong>.
        </p>
      )}

      {lockState.notice && (
        <p className="dem-info etu-notice" role="status">
          {lockState.notice}
        </p>
      )}

      {!lockState.isUnlocked ? (
        <ListLockedBox
          title="La liste des étudiants est masquée"
          subtitle={
            <>
              Saisissez le mot de passe d&apos;accès pour consulter et traiter
              les dossiers étudiants pendant <strong>2 heures</strong>.
            </>
          }
          onUnlock={lockState.openUnlockDialog}
        />
      ) : (
        <>
          <div className="etu-toolbar">
            <search className="etu-search-form">
              <div className="etu-search-field">
                <Search />
                <input
                  type="search"
                  className="dem-search etu-search-input"
                  aria-label="Rechercher un étudiant"
                  placeholder="Rechercher par nom, email, CIN, N°, filière, groupe…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </search>
            <div
              className="dem-tabs etu-filter-tabs"
              role="group"
              aria-label="Filtrer les étudiants par statut"
            >
              {filterTabs.map((tab) => {
                const isActive = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    className={`dem-tab${isActive ? " on" : ""}`}
                    aria-pressed={isActive}
                    onClick={() => setStatusFilter(tab.id)}
                  >
                    <span>{tab.label}</span>
                    <span className="dem-tab-count">{tab.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {actionInfo && (
            <p className="dem-info" role="status">
              {actionInfo}
            </p>
          )}

          {error && (
            <p className="etu-banner-err" role="alert">
              {error}
            </p>
          )}

          {loading ? (
            <p className="dem-empty">Chargement des étudiants…</p>
          ) : filteredStudents.length === 0 ? (
            <p className="dem-empty">
              {unifiedStudents.length
                ? "Aucun étudiant ne correspond à votre recherche."
                : "Aucun compte étudiant ou demande enregistré pour le moment."}
            </p>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby={listTitleId}
              className="etu-table-wrap"
            >
              <table className="dem-table etu-table">
                <caption className="visually-hidden">
                  Liste unifiée des étudiants, leurs classes, statuts et actions
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Étudiant</th>
                    <th scope="col">Filière</th>
                    <th scope="col">Niveau</th>
                    <th scope="col">Section</th>
                    <th scope="col">Groupe</th>
                    <th scope="col">Statut</th>
                    <th scope="col" className="etu-col-actions">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s) => {
                    const statusMeta =
                      UNIFIED_STATUS[s.statutUnifie] ||
                      UNIFIED_STATUS.NON_RENSEIGNE;
                    const sectionLabel = resolveSection(s);
                    const filiereLabel = formatFiliere(s.filiere);
                    const niveauLabel = formatNiveau(s.niveau);
                    const isExpanded = expandedKey === s.key;
                    const isBusy = busyKey === s.key;

                    return (
                      <Fragment key={s.key}>
                        <tr>
                          <th scope="row">
                            <strong>{s.nomAffiche}</strong>
                            {(s.nomUtilisateur || s.idUtilisateur) && (
                              <small>
                                {[
                                  s.nomUtilisateur ? `@${s.nomUtilisateur}` : "",
                                  s.idUtilisateur ? `ID #${s.idUtilisateur}` : "",
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </small>
                            )}
                            <small>
                              {[s.email || "—", s.telephone]
                                .filter(Boolean)
                                .join(" · ")}
                            </small>
                          </th>
                          <td>
                            <span
                              className="etu-filiere-cell"
                              title={filiereFullName(s.filiere) || undefined}
                            >
                              {filiereLabel}
                            </span>
                          </td>
                          <td>
                            <span className="etu-niveau-cell">
                              {niveauLabel}
                            </span>
                          </td>
                          <td>
                            <span className="etu-section-cell">
                              {sectionLabel}
                            </span>
                          </td>
                          <td>
                            {s.groupe ? (
                              <span className="etu-groupe-pill">
                                {s.groupe}
                              </span>
                            ) : (
                              <span className="etu-muted-dash">—</span>
                            )}
                          </td>
                          <td>
                            <div className="etu-statut-cell">
                              <span className={`dem-chip ${statusMeta.cls}`}>
                                {statusMeta.label}
                              </span>
                              {s.statutUnifie === "EN_ATTENTE" && s.envoyeLe && (
                                <small className="etu-status-date">
                                  Envoyée le {formatDateShortFr(s.envoyeLe)}
                                </small>
                              )}
                              {(s.statutUnifie === "APPROUVE" ||
                                s.statutUnifie === "REFUSE") &&
                                s.traiteLe && (
                                  <small className="etu-status-date">
                                    Décision le {formatDateShortFr(s.traiteLe)}
                                  </small>
                                )}
                              {!s.actif && (
                                <small className="etu-inactive-note">
                                  Compte désactivé
                                </small>
                              )}
                              {s.statutUnifie === "REFUSE" && s.motifRefus && (
                                <small className="etu-refus-note">
                                  Motif : {s.motifRefus}
                                </small>
                              )}
                            </div>
                          </td>
                          <td className="etu-actions-td">
                            <div className="dem-actions etu-row-actions">
                              <button
                                type="button"
                                className="dem-btn"
                                aria-expanded={isExpanded}
                                aria-label={`${isExpanded ? "Masquer" : "Détails"} de ${s.nomAffiche}`}
                                onClick={() =>
                                  setExpandedKey(isExpanded ? null : s.key)
                                }
                              >
                                {isExpanded ? "Masquer" : "Détails"}
                              </button>
                              {s.statutUnifie === "EN_ATTENTE" && (
                                <>
                                  <button
                                    type="button"
                                    className="dem-btn ok"
                                    disabled={isBusy || !s.actif}
                                    aria-label={`Valider ${s.nomAffiche}`}
                                    title={
                                      !s.actif
                                        ? "Réactivez le compte étudiant avant de valider"
                                        : undefined
                                    }
                                    onClick={() => valider(s)}
                                  >
                                    {isBusy ? "Validation…" : "Valider"}
                                  </button>
                                  <button
                                    type="button"
                                    className="dem-btn no"
                                    disabled={isBusy || !s.actif}
                                    aria-label={`Refuser ${s.nomAffiche}`}
                                    title={
                                      !s.actif
                                        ? "Réactivez le compte étudiant avant de refuser"
                                        : undefined
                                    }
                                    onClick={() => openRefus(s)}
                                  >
                                    Refuser
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="dem-detail-row">
                            <td colSpan={7}>
                              <dl className="dem-grid">
                                <div>
                                  <dt>Email</dt>
                                  <dd>{s.email || "—"}</dd>
                                </div>
                                <div>
                                  <dt>Téléphone</dt>
                                  <dd>{s.telephone || "—"}</dd>
                                </div>
                                <div>
                                  <dt>N° d&apos;inscription</dt>
                                  <dd>{s.numeroEtudiant || "—"}</dd>
                                </div>
                                <div>
                                  <dt>CIN</dt>
                                  <dd>{s.cin || "—"}</dd>
                                </div>
                                <div>
                                  <dt>Date de naissance</dt>
                                  <dd>{formatBirthDate(s.dateNaissance)}</dd>
                                </div>
                                <div>
                                  <dt>Établissement</dt>
                                  <dd>{s.etablissement || "—"}</dd>
                                </div>
                                <div>
                                  <dt>Année universitaire</dt>
                                  <dd>{s.anneeUniversitaire || "—"}</dd>
                                </div>
                                <div>
                                  <dt>Filière</dt>
                                  <dd>
                                    {filiereFullName(s.filiere)
                                      ? `${filiereLabel} — ${filiereFullName(s.filiere)}`
                                      : filiereLabel}
                                  </dd>
                                </div>
                                <div>
                                  <dt>Niveau</dt>
                                  <dd>{niveauLabel}</dd>
                                </div>
                                <div>
                                  <dt>Section</dt>
                                  <dd>{sectionLabel}</dd>
                                </div>
                                <div>
                                  <dt>Groupe</dt>
                                  <dd>{s.groupe || "—"}</dd>
                                </div>
                                <div>
                                  <dt>Compte</dt>
                                  <dd>
                                    {s.idUtilisateur
                                      ? `ID #${s.idUtilisateur}${s.nomUtilisateur ? ` (@${s.nomUtilisateur})` : ""} · ${s.actif ? "Actif" : "Désactivé"}`
                                      : "Demande locale"}
                                  </dd>
                                </div>
                              </dl>
                              {s.envoyeLe && (
                                <p className="dem-muted">
                                  Envoyée le {formatDateTimeFr(s.envoyeLe)}
                                </p>
                              )}
                              {s.statutUnifie === "REFUSE" && s.motifRefus && (
                                <p className="dem-motif">
                                  Motif du refus : {s.motifRefus}
                                </p>
                              )}
                              {s.traiteLe && (
                                <p className="dem-muted">
                                  Décision le {formatDateTimeFr(s.traiteLe)}
                                </p>
                              )}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <ListUnlockDialog
        title="Déverrouiller la liste des étudiants"
        lead={
          <>
            Entrez le mot de passe d&apos;accès pour afficher la liste des
            étudiants pendant <strong>2 heures</strong>.
          </>
        }
        dialogRef={lockState.dialogRef}
        pwdInputRef={lockState.pwdInputRef}
        password={lockState.password}
        onPasswordChange={(val) => {
          lockState.setPassword(val);
          if (lockState.pwdError) lockState.setPwdError("");
        }}
        showPwd={lockState.showPwd}
        onToggleShowPwd={() => lockState.setShowPwd((v) => !v)}
        pwdError={lockState.pwdError}
        unlocking={lockState.unlocking}
        onSubmit={lockState.handleUnlockSubmit}
        onClose={lockState.handleDialogClose}
      />

      <dialog
        ref={rejectDialogRef}
        className="etu-dialog etu-refus-dialog"
        aria-labelledby={rejectTitleId}
        closedby="any"
        onClose={handleRejectDialogClose}
      >
        {refus && (
          <form onSubmit={confirmerRefus} noValidate>
            <h1 id={rejectTitleId}>Refuser la demande de {refus.nomAffiche}</h1>
            <p className="etu-dialog-lead">
              L&apos;étudiant verra ce motif et pourra corriger puis renvoyer sa
              demande.
            </p>
            <div className="etu-field">
              <label htmlFor={rejectReasonId}>
                Motif du refus <span aria-hidden="true">*</span>
              </label>
              <textarea
                id={rejectReasonId}
                ref={rejectTextareaRef}
                rows={4}
                autoFocus
                required
                className="etu-refus-textarea"
                placeholder="Motif du refus (5 caractères minimum)"
                value={motif}
                aria-invalid={Boolean(refusError)}
                aria-describedby={refusError ? rejectErrId : undefined}
                onChange={(e) => {
                  setMotif(e.target.value);
                  if (refusError) setRefusError("");
                }}
              />
              {refusError && (
                <p id={rejectErrId} className="dem-err" role="alert">
                  {refusError}
                </p>
              )}
            </div>
            <div className="dem-actions end">
              <button
                type="button"
                className="dem-btn"
                disabled={refusSubmitting}
                onClick={() => rejectDialogRef.current?.close()}
              >
                Annuler
              </button>
              <button
                type="submit"
                className="dem-btn no"
                disabled={refusSubmitting}
              >
                {refusSubmitting ? "Envoi…" : "Confirmer le refus"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </section>
  );
}
