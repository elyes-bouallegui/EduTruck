import { useMemo } from "react";
import StudentCard from "./CarteEtudiant";
import RoadTruck from "./CamionRoute";
import useCardTilt from "./useInclinaisonCarte";

/**
 * Mise en page commune : panneau bleu (logo, titre, carte live, route) à gauche,
 * contenu (children) à droite. Utilise les classes de Register.css.
 * Props : heading, lead, card {nomUtilisateur,email,telephone}, badge, cardDone, onKeyDown
 */
export default function AuthLayout({
  heading,
  lead,
  card = {},
  badge,
  cardDone = false,
  onKeyDown,
  children,
}) {
  const { cardRef, tilt, untilt } = useCardTilt();
  const cardNum = useMemo(
    () => "ET-" + Math.floor(1000 + Math.random() * 9000),
    [],
  );

  return (
    <div className="reg" onKeyDown={onKeyDown}>
      <section className="reg-left">
        <div className="reg-logo">
          Edu<b>Truck</b>
        </div>
        <h1 className="reg-big">{heading}</h1>
        <p className="reg-lead">{lead}</p>
        <div className="reg-chips">
          <span>📚 Cours</span>
          <span>🎬 Ressources</span>
          <span>🚀 Opportunités</span>
        </div>

        <StudentCard
          cardRef={cardRef}
          preview={null}
          nomUtilisateur={card.nomUtilisateur || ""}
          email={card.email || ""}
          telephone={card.telephone || ""}
          badge={badge}
          cardNum={cardNum}
          done={cardDone}
          onTilt={tilt}
          onUntilt={untilt}
        />

        <RoadTruck />
      </section>

      <section className="reg-right">
        <div className="reg-panel">{children}</div>
      </section>
    </div>
  );
}
