import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../composants/icones";
import EtudiantLayout from "./MiseEnPageEtudiant";
import InfosUniversiteBanner from "./BanniereInfosUniversite";
import {
  decision,
  fmt,
  getReleve,
  mention,
  mentionClass,
  moyenneGenerale,
  moyenneMatiere,
} from "./utils/donneesEtudiant";
import "./TableauDeBord.css";

function Sparkline({ id }) {
  const d = "M0 38 C14 36 18 30 28 31 S44 38 54 26 S72 14 82 16 S94 6 100 4";
  return (
    <svg className="summary-sparkline" viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f02645" stopOpacity=".28" />
          <stop offset="100%" stopColor="#f02645" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L100 44 L0 44Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke="#f02645" strokeWidth="2.4" strokeLinecap="round" opacity=".55" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function LaurelBranch() {
  const leaves = [[12, 46, -55], [8, 37, -40], [7, 28, -25], [9, 19, -10], [14, 11, 10]];
  return (
    <g>
      <path d="M30 55 C17 51 9 40 9 24" fill="none" stroke="url(#laurelGold)" strokeWidth="1.8" strokeLinecap="round" />
      {leaves.map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx="2.6" ry="5.5" transform={`rotate(${r} ${x} ${y})`} fill="url(#laurelGold)" />
      ))}
    </g>
  );
}

function Laurel() {
  return (
    <svg className="summary-laurel" viewBox="0 0 60 60" aria-hidden="true">
      <defs>
        <linearGradient id="laurelGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f0b94a" />
          <stop offset="100%" stopColor="#c9822a" />
        </linearGradient>
      </defs>
      <LaurelBranch />
      <g transform="translate(60 0) scale(-1 1)"><LaurelBranch /></g>
    </svg>
  );
}

function Confetti() {
  return (
    <svg className="summary-confetti" viewBox="0 0 54 54" aria-hidden="true">
      <g stroke="#f02645" strokeWidth="2.2" strokeLinecap="round">
        <path d="M27 6v7M27 41v7M6 27h7M41 27h7M12 12l5 5M37 37l5 5M42 12l-5 5M12 42l5-5" />
      </g>
      <circle cx="20" cy="8" r="1.8" fill="#f6a0ad" />
      <circle cx="46" cy="30" r="1.8" fill="#f6a0ad" />
      <circle cx="9" cy="36" r="1.8" fill="#f6a0ad" />
    </svg>
  );
}

const SummaryIcons = {
  cap: (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 3 1 9l11 6 9-4.9V17h2V9L12 3Z" />
      <path d="M5 13.2V17c0 1.7 3.1 3 7 3s7-1.3 7-3v-3.8l-7 3.8-7-3.8Z" />
    </svg>
  ),
  calendar: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="17" rx="3" fill="currentColor" />
      <rect x="7" y="2" width="2" height="5" rx="1" fill="currentColor" />
      <rect x="15" y="2" width="2" height="5" rx="1" fill="currentColor" />
      <g fill="#fff">
        <rect x="6.5" y="10.5" width="3" height="2.4" rx=".6" />
        <rect x="10.5" y="10.5" width="3" height="2.4" rx=".6" />
        <rect x="14.5" y="10.5" width="3" height="2.4" rx=".6" />
        <rect x="6.5" y="15" width="3" height="2.4" rx=".6" />
        <rect x="10.5" y="15" width="3" height="2.4" rx=".6" />
      </g>
    </svg>
  ),
  trophy: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g fill="currentColor">
        <path d="M7 3h10v7a5 5 0 0 1-10 0V3Z" />
        <rect x="11" y="14.5" width="2" height="3.5" />
        <rect x="7.5" y="18" width="9" height="2.5" rx="1" />
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M7 5H4.5v1.5C4.5 9 5.5 10.5 7.5 11" />
        <path d="M17 5h2.5v1.5c0 2.5-1 4-3 4.5" />
      </g>
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <path d="M7.5 12.4l3 3 6-6.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

function Heart() {
  return (
    <svg className="welcome-heart" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 20.5C12 20.5 3.5 15 3.5 8.8C3.5 5.6 6 3.2 9 3.2C10.6 3.2 12 4.2 12 4.2C12 4.2 13.4 3.2 15 3.2C18 3.2 20.5 5.6 20.5 8.8C20.5 15 12 20.5 12 20.5Z" />
    </svg>
  );
}

const GAUGE_START = 132;
const GAUGE_SWEEP = 275;

function arc(r, from, to) {
  const rad = (a) => (a * Math.PI) / 180;
  const p = (a) => [100 + r * Math.cos(rad(a)), 100 + r * Math.sin(rad(a))];
  const [x1, y1] = p(from);
  const [x2, y2] = p(to);
  const large = to - from > 180 ? 1 : 0;
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

function ProgressGauge({ value = 0 }) {
  const pct = Math.max(0, Math.min(100, value)) / 100;
  const R = 80;

  return (
    <div className="perf-gauge" role="img" aria-label={`Progression de ${value} pour cent`}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <linearGradient id="perfGaugeGrad" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="180" y2="0">
            <stop offset="0%" stopColor="#c90f2c" />
            <stop offset="60%" stopColor="#e5304b" />
            <stop offset="100%" stopColor="#f4a3af" />
          </linearGradient>
        </defs>
        <path className="perf-gauge-track" d={arc(R, GAUGE_START, GAUGE_START + GAUGE_SWEEP)} />
        {pct > 0 && (
          <path
            className="perf-gauge-value"
            d={arc(R, GAUGE_START, GAUGE_START + GAUGE_SWEEP * pct)}
            stroke="url(#perfGaugeGrad)"
          />
        )}
      </svg>

      <div className="perf-gauge-center">
        <strong>{value}%</strong>
        <span>Complété</span>
      </div>
    </div>
  );
}

function smoothPath(pts) {
  if (pts.length < 2) return "";
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

function PerformanceChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <div className="perf-chart" style={{ display: "grid", placeItems: "center", minHeight: 160 }}>
        <p style={{ margin: 0, color: "#777781", fontSize: 13 }}>
          Les notes saisies apparaîtront ici dès les premières évaluations.
        </p>
      </div>
    );
  }

  const ptsSource = data.length === 1 ? [data[0], { ...data[0], label: `${data[0].label} ` }] : data;
  const n = ptsSource.length;
  const PAD = 4;
  const pts = ptsSource.map((d, i) => ({
    ...d,
    x: n > 1 ? PAD + (i * (100 - 2 * PAD)) / (n - 1) : 50,
    y: 100 - (Math.max(0, Math.min(20, d.value)) / 20) * 100,
  }));

  const line = smoothPath(pts);
  const last = pts[n - 1];

  return (
    <div className="perf-chart">
      <div className="perf-plot">
        {[20, 15, 10, 5, 0].map((v) => (
          <span key={v} className="perf-ylabel" style={{ top: `${100 - (v / 20) * 100}%` }}>
            {v}
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`Moyenne actuelle ${fmt(last.value)} sur 20`}>
          <defs>
            <linearGradient id="perfChartFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#cb102e" stopOpacity=".26" />
              <stop offset="100%" stopColor="#cb102e" stopOpacity=".03" />
            </linearGradient>
          </defs>
          {[0, 25, 50, 75, 100].map((y) => (
            <line key={y} x1="0" x2="100" y1={y} y2={y} className="perf-grid" vectorEffect="non-scaling-stroke" />
          ))}
          <path d={`${line} L${last.x} 100 L${pts[0].x} 100Z`} fill="url(#perfChartFill)" />
          <path d={line} className="perf-line" vectorEffect="non-scaling-stroke" />
        </svg>
        {pts.slice(0, data.length).map((p) => (
          <i key={p.label} className="perf-dot" style={{ left: `${p.x}%`, top: `${p.y}%` }} />
        ))}
        <span className="perf-tip" style={{ left: `${last.x}%`, top: `${last.y}%` }}>
          {fmt(last.value)}
        </span>
        <div className="perf-months">
          {pts.slice(0, data.length).map((p) => (
            <span key={p.label} style={{ left: `${p.x}%` }}>
              {p.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Dashboard({ displayName = "Étudiant", onLogout }) {
  const firstName = displayName.trim().split(/\s+/)[0] || "Étudiant";
  const [releve, setReleve] = useState(null);
  const [semId, setSemId] = useState("S1");

  useEffect(() => {
    let active = true;
    getReleve().then((r) => {
      if (active) setReleve(r);
    });
    return () => {
      active = false;
    };
  }, []);

  const semestre = releve?.semestres.find((s) => s.id === semId) || releve?.semestres[0];
  const subjectsWithAvg = useMemo(
    () =>
      (semestre?.matieres || []).map((m) => ({
        ...m,
        average: moyenneMatiere(m),
      })),
    [semestre],
  );

  const gradedSubjects = subjectsWithAvg.filter((m) => m.average !== null);
  const overallAvg =
    moyenneGenerale(semestre?.matieres || []) ?? releve?.moyenneServeur ?? null;
  const totalSubjects = subjectsWithAvg.length;
  const progressPct = totalSubjects
    ? Math.round((gradedSubjects.length / totalSubjects) * 100)
    : overallAvg !== null
      ? 100
      : 0;
  const verdict = decision(overallAvg, semestre?.statut || "en_cours");

  const chartSeries = useMemo(() => {
    if (!releve?.notesBrutes?.length) return [];
    const sorted = [...releve.notesBrutes]
      .filter((n) => n.valeur !== "" && n.valeur !== null)
      .reverse()
      .slice(-6);
    return sorted.map((n, idx) => {
      const bareme = Number(n.evaluation?.bareme) || 20;
      const val = (Number(n.valeur) / bareme) * 20;
      return {
        label: n.evaluation?.typeEvaluation || `Év.${idx + 1}`,
        value: Number(val.toFixed(2)),
      };
    });
  }, [releve]);

  const newsItems = useMemo(() => {
    const items = [];
    if (releve?.notesBrutes?.length) {
      releve.notesBrutes.slice(0, 3).forEach((n) => {
        if (n.valeur !== "" && n.valeur !== null) {
          items.push({
            title: `${n.evaluation?.titre || "Évaluation"} : ${n.valeur}/${n.evaluation?.bareme || 20}`,
            date: n.evaluation?.dateEvaluation || "Récemment",
          });
        }
      });
    }
    if (items.length === 0) {
      items.push(
        {
          title:
            releve?.etudiant?.statutAcademique === "APPROUVE"
              ? `Dossier validé · ${releve.etudiant.groupe || "Groupe assigné"}`
              : "Complète ton dossier universitaire pour accéder à ta classe",
          date: releve?.etudiant?.annee || "Aujourd'hui",
        },
        {
          title: "Consulte tes bulletins dès leur validation par l'administration",
          date: "Information",
        },
      );
    }
    return items;
  }, [releve]);

  const topPodium = (releve?.ranking || []).slice(0, 3);

  return (
    <EtudiantLayout active="dashboard" displayName={displayName} onLogout={onLogout}>
      <InfosUniversiteBanner displayName={displayName} />

      <section className="welcome-banner">
        <div className="welcome-copy">
          <h1>
            Bonjour {firstName} ! <Heart />
          </h1>
          <p>
            {releve?.etudiant?.statutAcademique === "APPROUVE"
              ? `${releve.etudiant.niveau} · ${releve.etudiant.filiere}${releve.etudiant.groupe ? ` · ${releve.etudiant.groupe}` : ""}`
              : "Suis tes matières, tes notes et tes bulletins en temps réel."}
          </p>
          <Link to="/etudiant/bulletins" className="welcome-button">
            Voir mes bulletins <Icon name="arrow" size={17} />
          </Link>
        </div>
      </section>

      <section className="summary-grid" aria-label="Résumé académique">
        <article className="summary-card">
          <div className="summary-icon">{SummaryIcons.cap}</div>
          <div className="summary-content">
            <span>Ma moyenne générale</span>
            <strong>
              {fmt(overallAvg)} <small>/ 20</small>
            </strong>
            <small>{mention(overallAvg)}</small>
          </div>
          <Sparkline id="spark1" />
        </article>

        <article className="summary-card">
          <div className="summary-icon">{SummaryIcons.calendar}</div>
          <div className="summary-content">
            <span>Mes matières</span>
            <strong>{releve ? totalSubjects : "…"}</strong>
            <small>
              {gradedSubjects.length} notée{gradedSubjects.length > 1 ? "s" : ""}
            </small>
          </div>
          <Sparkline id="spark2" />
        </article>

        <article className="summary-card">
          <div className="summary-icon">{SummaryIcons.trophy}</div>
          <div className="summary-content">
            <span>Ma position</span>
            <strong>
              {semestre?.rang
                ? `${semestre.rang}${semestre.rang === 1 ? "er" : "e"}`
                : "—"}
            </strong>
            <small>
              {semestre?.effectif
                ? `sur ${semestre.effectif} étudiants`
                : "Classement après notes"}
            </small>
          </div>
          <Laurel />
        </article>

        <article className="summary-card">
          <div className="summary-icon">{SummaryIcons.check}</div>
          <div className="summary-content">
            <span>Statut</span>
            <strong className="admitted-pill">{verdict}</strong>
            <small>{releve?.etudiant?.annee || ""}</small>
          </div>
          <Confetti />
        </article>
      </section>

      <section className="middle-grid">
        <article className="panel performance-panel">
          <div className="panel-heading">
            <div className="heading-title">
              <span className="heading-icon">
                <Icon name="chart" />
              </span>
              <h2>Ma performance</h2>
            </div>
            <div className="seg" role="group" aria-label="Semestre">
              {(releve?.semestres || []).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`period-select${s.id === semId ? " on" : ""}`}
                  aria-pressed={s.id === semId}
                  onClick={() => setSemId(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <div className="performance-content">
            <ProgressGauge value={progressPct} />
            <PerformanceChart data={chartSeries} />
          </div>
        </article>

        <section className="panel ranking-panel">
          <div className="panel-heading">
            <div className="heading-title">
              <span className="heading-icon">
                <Icon name="trophy" />
              </span>
              <h2>Classement du groupe</h2>
            </div>
          </div>

          {topPodium.length === 0 ? (
            <p style={{ margin: "24px 0", textAlign: "center", color: "#777781", fontSize: 13.5 }}>
              Le classement du groupe apparaîtra dès que les premières notes seront enregistrées.
            </p>
          ) : (
            <div className="podium">
              {topPodium.map((entry) => (
                <div key={entry.etudiantId} className={`podium-student place-${entry.rang}`}>
                  <strong>
                    {Number(entry.etudiantId) === Number(releve?.etudiant?.idUtilisateur)
                      ? "Vous"
                      : `Étudiant #${entry.etudiantId}`}
                  </strong>
                  <b>{fmt(entry.moyenne)}</b>
                  <div className="podium-step">{entry.rang}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </section>

      <section className="bottom-grid">
        <article className="panel subjects-panel">
          <div className="panel-heading">
            <div className="heading-title">
              <span className="heading-icon">
                <Icon name="file" />
              </span>
              <h2>Mes matières</h2>
            </div>
            <Link to="/etudiant/notes" className="see-all">
              Voir toutes les matières <Icon name="arrow" size={15} />
            </Link>
          </div>
          <div className="subjects-table-wrap">
            <table className="subjects-table">
              <thead>
                <tr>
                  <th>Matière</th>
                  <th>Coefficient</th>
                  <th>Note moyenne</th>
                  <th>Mention</th>
                </tr>
              </thead>
              <tbody>
                {subjectsWithAvg.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", color: "#777781", padding: 20 }}>
                      Aucune matière associée pour ce semestre pour le moment.
                    </td>
                  </tr>
                ) : (
                  subjectsWithAvg.slice(0, 6).map((subject) => (
                    <tr key={subject.nom}>
                      <td>
                        <span className={`subject-icon ${subject.icon}`}>
                          <Icon name={subject.icon} size={16} />
                        </span>
                        <strong>{subject.nom}</strong>
                      </td>
                      <td>{subject.coef}</td>
                      <td>
                        <b>{fmt(subject.average)}</b>
                      </td>
                      <td>
                        <span className={`mention ${mentionClass(subject.average)}`}>
                          {mention(subject.average)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>

        <article className="panel news-panel">
          <div className="panel-heading">
            <div className="heading-title">
              <span className="heading-icon">
                <Icon name="megaphone" />
              </span>
              <h2>Dernières actualités</h2>
            </div>
            <Link to="/etudiant/messages" className="news-more">
              Messagerie <Icon name="arrow" size={14} />
            </Link>
          </div>
          <div className="news-list">
            {newsItems.map((item) => (
              <div className="news-item" key={item.title}>
                <span className="news-dot" />
                <strong>{item.title}</strong>
                <time>{item.date}</time>
              </div>
            ))}
          </div>
          <span className="news-book-img" aria-hidden="true" />
        </article>

        <aside className="quote-card">
          <span className="quote-mark">“</span>
          <p>Le succès commence par une bonne organisation.</p>
          <svg className="quote-heart" viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
            <path d="M12 20.5C12 20.5 3.5 15 3.5 8.8C3.5 5.6 6 3.2 9 3.2C10.6 3.2 12 4.2 12 4.2C12 4.2 13.4 3.2 15 3.2C18 3.2 20.5 5.6 20.5 8.8C20.5 15 12 20.5 12 20.5Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </aside>
      </section>
    </EtudiantLayout>
  );
}
