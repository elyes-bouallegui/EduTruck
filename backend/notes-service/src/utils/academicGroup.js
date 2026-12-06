const GROUP_FIELDS = ["niveau", "filiere", "specialite", "groupe"];

const clean = (value) => String(value ?? "").trim();

// Trimmed group values read from SOAP arguments (or any object).
const readGroup = (source) =>
  Object.fromEntries(GROUP_FIELDS.map((f) => [f, clean(source?.[f])]));

const missingGroupFields = (group) => GROUP_FIELDS.filter((f) => !group[f]);

const groupFilter = (source) => {
  const where = {};
  for (const f of GROUP_FIELDS) {
    const v = clean(source?.[f]);
    if (v) where[f] = v;
  }
  return where;
};

const formatGroup = (source) =>
  Object.fromEntries(GROUP_FIELDS.map((f) => [f, source?.[f] ?? ""]));

const EMPTY_GROUP = Object.freeze(formatGroup({}));

const hasGroup = (source) =>
  GROUP_FIELDS.every((f) => clean(source?.[f]) !== "");

const sameGroup = (a, b) =>
  GROUP_FIELDS.every((f) => clean(a?.[f]) === clean(b?.[f]));

module.exports = {
  GROUP_FIELDS,
  EMPTY_GROUP,
  readGroup,
  missingGroupFields,
  groupFilter,
  formatGroup,
  hasGroup,
  sameGroup,
};
