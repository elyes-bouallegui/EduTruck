import { useRef } from "react";

/**
 * Effet 3D de la carte étudiant (inclinaison + reflet qui suit la souris).
 * Utilisation : const { cardRef, tilt, untilt } = useCardTilt();
 *   <StudentCard cardRef={cardRef} onTilt={tilt} onUntilt={untilt} ... />
 */
export default function useCardTilt() {
  const cardRef = useRef(null);

  const tilt = (e) => {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--ry", x * 14 + "deg");
    el.style.setProperty("--rx", -y * 14 + "deg");
    el.style.setProperty("--sx", 50 - x * 120 + "%");
  };

  const untilt = () => {
    ["--ry", "--rx", "--sx"].forEach((k) =>
      cardRef.current?.style.removeProperty(k),
    );
  };

  return { cardRef, tilt, untilt };
}
