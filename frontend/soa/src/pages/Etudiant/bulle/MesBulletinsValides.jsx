import { useSoumissions, bulletinsDe, moyenneGenerale } from "../../Enseignant/utils/soumissions";
import { genererBulletinEtudiant } from "../../Enseignant/utils/pdfNotes";
import "./MesBulletinsValides.css";

const fmt = (v) => (v == null ? "—" : (Math.round(v * 100) / 100).toString().replace(".", ","));

export default function MesBulletinsValides({ displayName }) {
  const liste = useSoumissions();
  const bulletins = bulletinsDe(liste, displayName); // uniquement les SIENS, uniquement VALIDÉS
  const moyenne = moyenneGenerale(bulletins);

  if (bulletins.length === 0)
    return (
      <p className="mbv-empty">
        Aucun bulletin publié pour le moment. Vos bulletins apparaissent ici dès que l'administration valide les notes.
      </p>
    );

  return (
    <section className="mbv">
      <div className="mbv-top">
        <div>
          <span className="mbv-kicker">Moyenne générale</span>
          <strong className="mbv-avg">{fmt(moyenne)} <small>/ 20</small></strong>
        </div>
        <button type="button" className="mbv-btn"
                onClick={() => genererBulletinEtudiant({ nom: displayName, bulletins, moyenne })}>
          Télécharger mon bulletin (PDF)
        </button>
      </div>

      <div className="mbv-grid">
        {bulletins.map((b) => (
          <article key={b.id} className="mbv-card">
            <h3>{b.matiere}</h3>
            <p className="mbv-muted">{b.classe} · coefficient {b.coef}</p>
            <ul>
              {b.types.map((t) => (
                <li key={t}><span>{t}</span><b>{fmt(b.notes[t])}</b></li>
              ))}
            </ul>
            <div className="mbv-moy"><span>Moyenne</span><b>{fmt(b.moy)}</b></div>
          </article>
        ))}
      </div>
    </section>
  );
}