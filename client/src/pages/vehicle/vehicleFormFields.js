// A number field's text as the whole number the API takes, or null when empty.
export const wholeNumberOrNull = (text) => {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isInteger(value) ? value : Number.NaN;
};

export const textOf = (value) => (value == null ? "" : String(value));
