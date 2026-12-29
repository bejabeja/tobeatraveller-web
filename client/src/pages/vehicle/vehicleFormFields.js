// A number field's text as the whole number the API takes, or null when empty.
export const wholeNumberOrNull = (text) => {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isInteger(value) ? value : Number.NaN;
};

export const textOf = (value) => (value == null ? "" : String(value));

export const OTHER_KIND = "other";
// What nearly every van is reminded of, the one with a fixed date first.
export const COMMON_KINDS = ["itv", "oil", "insurance", "tyres"];
