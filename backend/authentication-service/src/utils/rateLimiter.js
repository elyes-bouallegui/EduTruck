// Rate limiter en mémoire (par clé).
// Suffisant pour un service SOAP mono-instance comme authentication-service.
// Pour une infra multi-instance, remplacer par un store Redis partagé.

const buckets = new Map(); // clé -> [{ timestamp }]
const SWEEP_INTERVAL_MS = 5 * 60 * 1000;
let lastSweep = Date.now();

// Nettoyage périodique des entrées expirées (évite la fuite de mémoire).
function sweep() {
  const now = Date.now();
  if (now - lastSweep < SWEEP_INTERVAL_MS) return;
  lastSweep = now;
  for (const [key, hits] of buckets) {
    const fresh = hits.filter((h) => now - h.timestamp < 3600 * 1000);
    if (fresh.length === 0) {
      buckets.delete(key);
    } else {
      buckets.set(key, fresh);
    }
  }
}

/**
 * Vérifie si une action est autorisée pour une clé donnée.
 * Si autorisé, enregistre l'action dans le bucket.
 *
 * @param {string} key - identifiant de la clé (ex: "email:user@example.com")
 * @param {number} maxActions - nombre max d'actions dans la fenêtre
 * @param {number} windowMs - fenêtre en millisecondes
 * @returns {boolean} true si l'action est autorisée, false si limitée
 */
function isAllowed(key, maxActions, windowMs) {
  sweep();
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter(
    (h) => now - h.timestamp < windowMs,
  );

  if (hits.length >= maxActions) {
    buckets.set(key, hits);
    return false;
  }

  hits.push({ timestamp: now });
  buckets.set(key, hits);
  return true;
}

/**
 * Secondes restantes avant qu'une nouvelle action soit possible pour la clé.
 * @param {string} key
 * @param {number} windowMs
 * @returns {number}
 */
function secondsUntilReset(key, windowMs) {
  const now = Date.now();
  const hits = buckets.get(key) || [];
  if (hits.length === 0) return 0;
  const oldest = Math.min(...hits.map((h) => h.timestamp));
  const resetAt = oldest + windowMs;
  return Math.max(0, Math.ceil((resetAt - now) / 1000));
}

module.exports = { isAllowed, secondsUntilReset };
