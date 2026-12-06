import React from "react";
import Icon from "../../composants/icons";
import Sidebar from "../../composants/Sidebar";
import InfosUniversiteBanner from "./InfosUniversiteBanner";
import ClocheEtudiant from "./notif/ClocheEtudiant";
import "./Dashboard.css";

/*
  EduTruck - Dashboard étudiant
  Les notes, moyennes, classements et actualités ci-dessous sont des données
  de démonstration. Remplace-les ensuite par les données de ton API.
  Les visuels (bannière et carte citation) sont dans ./assets/.
*/

const SUBJECTS = [
  { name: "Algorithmique", coefficient: 3, average: 17.5, mention: "Très bien", icon: "code" },
  { name: "Base de données", coefficient: 3, average: 16.8, mention: "Bien", icon: "database" },
  { name: "Réseaux", coefficient: 2, average: 15.9, mention: "Bien", icon: "network" },
  { name: "Programmation Web", coefficient: 2, average: 16.2, mention: "Bien", icon: "globe" },
  { name: "Systèmes d'exploitation", coefficient: 2, average: 15.7, mention: "Assez bien", icon: "monitor" },
];

const RANKING = [
  { rank: 2, name: "Aya Ben Ali", average: "16,75", initials: "AB" },
  { rank: 1, name: "Eya Abroug", average: "16,75", initials: "EA" },
  { rank: 3, name: "Karim Saidi", average: "16,40", initials: "KS" },
];

const NEWS = [
  { title: "Publication des notes du semestre", date: "Aujourd'hui" },
  { title: "Réunion pédagogique", date: "Demain" },
  { title: "Calendrier des examens", date: "25 Nov. 2025" },
];

// Moyenne de l'étudiant à la fin de chaque mois (sur 20) : courbe « Ma performance »
const MONTHLY = [
  { label: "Oct", value: 9.5 },
  { label: "Nov", value: 13.2 },
  { label: "Déc", value: 14.2 },
  { label: "Jan", value: 15.3 },
  { label: "Fév", value: 16.75 },
];

const fmt = (v) => v.toFixed(2).replace(".", ",");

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

/* Icônes pleines pour les cartes de résumé */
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

/* ================= JAUGE DE PROGRESSION ================= */

// Angles en degrés, comptés dans le sens horaire à partir de la droite (3 h).
// L'arc commence en bas à gauche et se termine en bas à droite : il reste ouvert en bas.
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

function ProgressGauge({ value = 84 }) {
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

        {/* piste grise (arc complet) */}
        <path className="perf-gauge-track" d={arc(R, GAUGE_START, GAUGE_START + GAUGE_SWEEP)} />

        {/* partie remplie */}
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
        <span>Progression</span>

        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <g fill="currentColor">
            <rect x="2.5" y="13" width="5" height="8" rx="1.2" />
            <rect x="9.5" y="9" width="5" height="12" rx="1.2" />
            <rect x="16.5" y="5.5" width="5" height="15.5" rx="1.2" />
            <circle cx="19" cy="2.6" r="1.7" />
          </g>
        </svg>
      </div>
    </div>
  );
}

/* ================= COURBE DE PERFORMANCE ================= */

// Courbe lissée qui passe par tous les points (Catmull-Rom converti en Bézier)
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

function PerformanceChart({ data = MONTHLY }) {
  const n = data.length;
  const PAD = 4; // marge (en %) à gauche du 1er point et à droite du dernier

  // x et y en pourcentage de la zone de tracé (y = 0 en haut = note 20)
  const pts = data.map((d, i) => ({
    ...d,
    x: n > 1 ? PAD + (i * (100 - 2 * PAD)) / (n - 1) : 50,
    y: 100 - (Math.max(0, Math.min(20, d.value)) / 20) * 100,
  }));

  const line = smoothPath(pts);
  const last = pts[n - 1];

  return (
    <div className="perf-chart">
      <div className="perf-plot">
        {/* graduations de l'axe vertical */}
        {[20, 15, 10, 5, 0].map((v) => (
          <span key={v} className="perf-ylabel" style={{ top: `${100 - (v / 20) * 100}%` }}>
            {v}
          </span>
        ))}

        {/* grille, aire et ligne (étirées) */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          role="img"
          aria-label={`Évolution de la moyenne sur ${n} mois, dernière valeur ${fmt(last.value)}`}
        >
          <defs>
            <linearGradient id="perfChartFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#cb102e" stopOpacity=".26" />
              <stop offset="100%" stopColor="#cb102e" stopOpacity=".03" />
            </linearGradient>
          </defs>

          {[0, 25, 50, 75, 100].map((y) => (
            <line key={y} x1="0" x2="100" y1={y} y2={y} className="perf-grid" vectorEffect="non-scaling-stroke" />
          ))}
          <line x1="0" x2="0" y1="0" y2="100" className="perf-grid" vectorEffect="non-scaling-stroke" />

          <path d={`${line} L${last.x} 100 L${pts[0].x} 100Z`} fill="url(#perfChartFill)" />
          <path d={line} className="perf-line" vectorEffect="non-scaling-stroke" />
        </svg>

        {/* points (en HTML pour rester bien ronds) */}
        {pts.map((p) => (
          <i key={p.label} className="perf-dot" style={{ left: `${p.x}%`, top: `${p.y}%` }} />
        ))}

        <span className="perf-tip" style={{ left: `${last.x}%`, top: `${last.y}%` }}>
          {fmt(last.value)}
        </span>

        {/* mois, alignés sous chaque point */}
        <div className="perf-months">
          {pts.map((p) => (
            <span key={p.label} style={{ left: `${p.x}%` }}>
              {p.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ================= CLASSEMENT (podium) ================= */

// Confettis éparpillés : [left %, top %, taille px, couleur, rotation °]
const RANK_CONFETTI = [
  [5, 34, 9, "#ee1d43", 28], [9, 18, 6, "#d9d8de", -20], [13, 48, 8, "#d6d5db", 35],
  [16, 22, 7, "#ee1d43", -35], [22, 10, 6, "#f27a8c", 18], [27, 40, 9, "#c7c6cd", 40],
  [33, 16, 8, "#ee1d43", -18], [38, 8, 6, "#d9d8de", 30], [44, 30, 7, "#f27a8c", -40],
  [58, 14, 7, "#ee1d43", 22], [64, 8, 6, "#d9d8de", -30], [70, 26, 8, "#f27a8c", 38],
  [76, 38, 6, "#ee1d43", -24], [82, 12, 9, "#ee1d43", 32], [88, 24, 7, "#d9d8de", -36],
  [93, 16, 8, "#ee1d43", 20], [95, 44, 6, "#f27a8c", -28], [90, 58, 8, "#ee1d43", 34],
  [6, 62, 7, "#d9d8de", -30], [11, 70, 6, "#f27a8c", 25], [96, 72, 7, "#d9d8de", -20],
  [50, 6, 5, "#f27a8c", 15], [48, 42, 5, "#d9d8de", -25],
];

function RankingConfetti() {
  return (
    <div className="rk-confetti" aria-hidden="true">
      {RANK_CONFETTI.map(([x, y, s, color, rot], i) => (
        <i key={i} style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, background: color, transform: `rotate(${rot}deg)` }} />
      ))}
    </div>
  );
}

function CrownIcon() {
  return (
    <svg className="rk-crown" viewBox="0 0 34 26" aria-hidden="true">
      <defs>
        <linearGradient id="crownGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffc54d" />
          <stop offset="100%" stopColor="#e08a1e" />
        </linearGradient>
      </defs>
      <path d="M3 21 1.5 7l7.5 6 8-10 8 10 7.5-6L31 21Z" fill="url(#crownGold)" />
      <rect x="3" y="22" width="28" height="3" rx="1.5" fill="#d9821b" />
      <circle cx="1.5" cy="6.5" r="2" fill="#ffc54d" />
      <circle cx="17" cy="3" r="2.2" fill="#ffc54d" />
      <circle cx="32.5" cy="6.5" r="2" fill="#ffc54d" />
    </svg>
  );
}

/* Avatar « silhouette » : "m" = garçon (cheveux courts), "f" = fille (cheveux longs) */
function PodiumAvatar({ kind }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={`avBg-${kind}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f1f1f5" />
          <stop offset="100%" stopColor="#c9cad3" />
        </linearGradient>
        <clipPath id={`avClip-${kind}`}><circle cx="32" cy="32" r="32" /></clipPath>
      </defs>
      <g clipPath={`url(#avClip-${kind})`}>
        <rect width="64" height="64" fill={`url(#avBg-${kind})`} />
        {kind === "f" && (
          <path d="M16 62C14 34 18 10 32 9s18 25 16 53Z" fill="#1d1d22" />
        )}
        <path d="M6 66C6 50 18 44 32 44s26 6 26 22Z" fill="#2b2b32" />
        <rect x="27" y="36" width="10" height="10" rx="4" fill={kind === "f" ? "#e9dede" : "#9d9da6"} />
        <ellipse cx="32" cy="28" rx="10.5" ry="12.5" fill={kind === "f" ? "#f1e6e6" : "#a9a9b2"} />
        {kind === "m" && (
          <path d="M20.5 27C19 14 26 9 33 9s14 6 11.5 18c-1.5-6-5-9-12.5-9s-9.5 4-11.5 9Z" fill="#202026" />
        )}
        {kind === "f" && (
          <path d="M21 28c1-9 6-13 12-13 5 0 9 3 10.5 13-3-5-6-8-11-8s-8 3-11.5 8Z" fill="#1d1d22" />
        )}
      </g>
    </svg>
  );
}

const AVATAR_KIND = { 1: "f", 2: "m", 3: "m" }; // rang -> silhouette

function Ranking() {
  return (
    <section className="panel ranking-panel">
      <RankingConfetti />

      <div className="panel-heading">
        <div className="heading-title">
          <span className="heading-icon"><Icon name="trophy" /></span>
          <h2>Classement</h2>
        </div>
      </div>

      <div className="podium">
        {RANKING.map((student) => (
          <div key={student.rank} className={`podium-student place-${student.rank}`}>
            {student.rank === 1 && <CrownIcon />}
            <div className="pd-avatar" title={student.name}>
              <PodiumAvatar kind={AVATAR_KIND[student.rank]} />
            </div>
            <strong>{student.name}</strong>
            <b>{student.average}</b>
            <div className="podium-step">{student.rank}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Dashboard({ displayName = "Étudiant", onLogout }) {
  const firstName = displayName.trim().split(/\s+/)[0] || "Étudiant";
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "ET";


  return (
    <div className="student-dashboard">
      <Sidebar active="dashboard" onLogout={onLogout} />

      <main className="student-main">
        <header className="student-topbar">
          <label className="top-search">
            <Icon name="search" size={19} />
            <input type="search" placeholder="Rechercher..." aria-label="Rechercher" />
          </label>
          <div className="topbar-actions">
            <ClocheEtudiant displayName={displayName} />
            <button className="profile-menu" type="button">
              <span className="profile-avatar">{initials}</span>
              <strong>{displayName}</strong>
              <span className="profile-chevron">⌄</span>
            </button>
          </div>
        </header>

        {/* État de la demande « Informations université » */}
        <InfosUniversiteBanner displayName={displayName} />

        <section className="welcome-banner">
          <div className="welcome-copy">
            <h1>Bonjour {firstName} ! <Heart /></h1>
            <p>Continue à viser l'excellence, tu es sur la bonne voie ! <span className="welcome-muscle">💪</span></p>
            <a href="/etudiant/bulletins" className="welcome-button">Voir mes bulletins <Icon name="arrow" size={17} /></a>
          </div>
        </section>

        <section className="summary-grid" aria-label="Résumé académique">
          <article className="summary-card">
            <div className="summary-icon">{SummaryIcons.cap}</div>
            <div className="summary-content">
              <span>Ma moyenne générale</span>
              <strong>16,75 <small>/ 20</small></strong>
              <em>↑ +0,25</em>
            </div>
            <Sparkline id="spark1" />
          </article>

          <article className="summary-card">
            <div className="summary-icon">{SummaryIcons.calendar}</div>
            <div className="summary-content">
              <span>Mes matières</span>
              <strong>5</strong>
              <small>au total</small>
            </div>
            <Sparkline id="spark2" />
          </article>

          <article className="summary-card">
            <div className="summary-icon">{SummaryIcons.trophy}</div>
            <div className="summary-content">
              <span>Ma position</span>
              <strong>1er</strong>
              <small>sur 28 étudiants</small>
            </div>
            <Laurel />
          </article>

          <article className="summary-card">
            <div className="summary-icon">{SummaryIcons.check}</div>
            <div className="summary-content">
              <span>Statut</span>
              <strong className="admitted-pill">Admis</strong>
              <small>Bravo !</small>
            </div>
            <Confetti />
          </article>
        </section>

        <section className="middle-grid">
          <article className="panel performance-panel">
            <div className="panel-heading">
              <div className="heading-title"><span className="heading-icon"><Icon name="chart" /></span><h2>Ma performance</h2></div>
              <button className="period-select" type="button">Cette année <span>⌄</span></button>
            </div>
            <div className="performance-content">
              <ProgressGauge value={84} />
              <PerformanceChart data={MONTHLY} />
            </div>
          </article>
          <Ranking />
        </section>

        <section className="bottom-grid">
          <article className="panel subjects-panel">
            <div className="panel-heading">
              <div className="heading-title"><span className="heading-icon"><Icon name="file" /></span><h2>Mes matières</h2></div>
              <a href="/etudiant/notes" className="see-all">Voir toutes les matières <Icon name="arrow" size={15} /></a>
            </div>
            <div className="subjects-table-wrap">
              <table className="subjects-table">
                <thead><tr><th>Matière</th><th>Coefficient</th><th>Note moyenne</th><th>Mention</th></tr></thead>
                <tbody>
                  {SUBJECTS.map((subject) => (
                    <tr key={subject.name}>
                      <td><span className={`subject-icon ${subject.icon}`}><Icon name={subject.icon} size={16} /></span><strong>{subject.name}</strong></td>
                      <td>{subject.coefficient}</td>
                      <td><b>{subject.average.toFixed(2).replace(".", ",")}</b></td>
                      <td><span className={`mention mention-${subject.mention === "Très bien" ? "excellent" : subject.mention === "Bien" ? "good" : "average"}`}>{subject.mention}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          <article className="panel news-panel">
            <div className="panel-heading">
              <div className="heading-title"><span className="heading-icon"><Icon name="megaphone" /></span><h2>Dernières actualités</h2></div>
              <a href="/etudiant/messages" className="news-more">Voir plus <Icon name="arrow" size={14} /></a>
            </div>
            <div className="news-list">
              {NEWS.map((item) => (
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

        <footer className="student-footer">© {new Date().getFullYear()} EduTruck · Ton avenir commence ici.</footer>
      </main>
    </div>
  );
}