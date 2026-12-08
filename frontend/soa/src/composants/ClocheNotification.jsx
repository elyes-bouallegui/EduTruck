import { useEffect, useRef, useState } from "react";
import { Bell } from "./icones";
import "./ClocheNotification.css";

/* Cloche de notifications fonctionnelle :
   - badge avec le nombre de notifications non lues
   - panneau déroulant au clic
   - clic sur une notification = marquer comme lue
   - bouton "Tout marquer comme lu". */

export default function NotificationBell({ notifications, onMarkRead, onMarkAllRead }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const unread = notifications.filter((n) => !n.read).length;

  // Ferme le panneau quand on clique ailleurs
  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="nb" ref={ref}>
      <button
        type="button"
        className={"nb-bell" + (open ? " on" : "")}
        aria-label="Notifications"
        onClick={() => setOpen((o) => !o)}
      >
        <Bell />
        {unread > 0 && <b>{unread}</b>}
      </button>

      {open && (
        <div className="nb-panel">
          <div className="nb-head">
            <b>Notifications</b>
            {unread > 0 && (
              <span>
                {unread} nouvelle{unread > 1 ? "s" : ""}
              </span>
            )}
          </div>

          <div className="nb-list">
            {notifications.length === 0 && (
              <p className="nb-none">Aucune notification.</p>
            )}

            {notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                className={"nb-item" + (n.read ? "" : " unread")}
                onClick={() => onMarkRead(n.id)}
              >
                <i className="nb-dot" />
                <span>
                  <b>{n.title}</b>
                  <small>{n.text}</small>
                  <em>{n.time}</em>
                </span>
              </button>
            ))}
          </div>

          {unread > 0 && (
            <button type="button" className="nb-clear" onClick={onMarkAllRead}>
              Tout marquer comme lu
            </button>
          )}
        </div>
      )}
    </div>
  );
}