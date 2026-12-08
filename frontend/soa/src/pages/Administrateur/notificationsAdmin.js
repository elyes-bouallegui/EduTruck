import { createContext, useContext, useState } from "react";
import { INITIAL_NOTIFICATIONS } from "../../composants/donnees";

export const AdminNotificationsContext = createContext(null);

export function useAdminNotifications() {
  const ctx = useContext(AdminNotificationsContext);
  const [fallback, setFallback] = useState(INITIAL_NOTIFICATIONS);

  if (ctx) return ctx;

  return {
    notifications: fallback,
    pushNotification: (title, text) =>
      setFallback((prev) => [
        { id: Date.now(), title, text, time: "à l'instant", read: false },
        ...prev,
      ]),
    markRead: (id) =>
      setFallback((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
      ),
    markAllRead: () =>
      setFallback((prev) => prev.map((n) => ({ ...n, read: true }))),
  };
}
