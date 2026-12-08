export const PASSWORD_MIN_LENGTH = 8;

// HTML pattern attribute uses the RegExp 'v' flag in modern browsers.
export const PASSWORD_PATTERN = "(?=.*\\d)(?=.*[A-Z])(?=.*[^A-Za-z0-9\\s]).{8,}";

export const PASSWORD_RULES = [
  {
    id: "length",
    label: "8 caractères minimum",
    test: (v) => typeof v === "string" && v.length >= PASSWORD_MIN_LENGTH,
  },
  {
    id: "upper",
    label: "Au moins une lettre majuscule (A-Z)",
    test: (v) => typeof v === "string" && /[A-Z]/.test(v),
  },
  {
    id: "digit",
    label: "Au moins un chiffre (0-9)",
    test: (v) => typeof v === "string" && /\d/.test(v),
  },
  {
    id: "symbol",
    label: "Au moins un symbole (ex. @ ! # $)",
    test: (v) => typeof v === "string" && /[^A-Za-z0-9\s]/.test(v),
  },
];

export function validatePasswordStrength(value) {
  if (!value) return "Mot de passe requis.";
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Minimum ${PASSWORD_MIN_LENGTH} caractères.`;
  }

  const missing = [];
  if (!/[A-Z]/.test(value)) missing.push("une majuscule (A-Z)");
  if (!/\d/.test(value)) missing.push("un chiffre (0-9)");
  if (!/[^A-Za-z0-9\s]/.test(value)) missing.push("un symbole (ex. @ ! # $)");

  if (missing.length === 0) return "";
  if (missing.length === 1) return `Ajoutez au moins ${missing[0]}.`;
  const last = missing.pop();
  return `Ajoutez au moins ${missing.join(", ")} et ${last}.`;
}
