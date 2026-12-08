import { COLORS } from "./donnees";

export const colorOf = (id) => COLORS[(id - 1) % COLORS.length];

export const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;