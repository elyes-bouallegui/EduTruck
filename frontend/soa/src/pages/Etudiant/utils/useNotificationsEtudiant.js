// src/pages/Etudiant/useNotificationsEtudiant.js
// Notifications de l'étudiant, au format attendu par <NotificationBell /> :
// { id, title, text, time, read }.
// Elles viennent de l'état de sa demande « Informations université » :
// envoyée, validée ou refusée par l'administration.
// L'état « lu » est gardé dans le navigateur, par étudiant.
import { useCallback, useMemo, useState } from "react";
import { STATUT, useDemandeDe } from "./demandesUniversite";

const cle = (email) => `notifsEtudiantLues:${email}`;

const lireLues = (email) => {
  try {
    return JSON.parse(localStorage.getItem(cle(email)) || "[]");
  } catch {
    return [];
  }
};

const dateFr = (iso) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function construire(d) {
  if (!d) return [];

  const classe = [d.niveau, d.section, d.groupe].filter(Boolean).join(" · ");
  const liste = [
    {
      id: `${d.id}-envoyee`,
      title: "Demande envoyée",
      text: "L'administration va examiner tes informations.",
      date: d.envoyeLe,
      infoSeulement: true, // simple rappel : jamais « non lue »
    },
  ];

  if (d.statut === STATUT.VALIDE) {
    liste.push({
      id: `${d.id}-valide-${d.traiteLe}`,
      title: "Demande validée",
      text: `Tu es rattaché à ${classe}.`,
      date: d.traiteLe || d.envoyeLe,
    });
  }

  if (d.statut === STATUT.REFUSE) {
    liste.push({
      id: `${d.id}-refuse-${d.traiteLe}`,
      title: "Demande refusée",
      text: `Motif : ${d.motif}. Corrige tes informations puis renvoie-les.`,
      date: d.traiteLe || d.envoyeLe,
    });
  }

  return liste.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export default function useNotificationsEtudiant(email) {
  const demande = useDemandeDe(email);
  const [lues, setLues] = useState(() => lireLues(email));

  const enregistrer = useCallback(
    (ids) => {
      setLues(ids);
      try {
        localStorage.setItem(cle(email), JSON.stringify(ids));
      } catch {
        /* stockage indisponible : l'état « lu » ne sera pas conservé */
      }
    },
    [email],
  );

  const sources = useMemo(() => construire(demande), [demande]);

  const notifications = useMemo(
    () =>
      sources.map((n) => ({
        id: n.id,
        title: n.title,
        text: n.text,
        time: dateFr(n.date),
        read: n.infoSeulement || lues.includes(n.id),
      })),
    [sources, lues],
  );

  const markRead = useCallback(
    (id) => {
      if (!lues.includes(id)) enregistrer([...lues, id]);
    },
    [lues, enregistrer],
  );

  const markAllRead = useCallback(
    () => enregistrer([...new Set([...lues, ...sources.map((n) => n.id)])]),
    [lues, sources, enregistrer],
  );

  return { notifications, markRead, markAllRead };
}