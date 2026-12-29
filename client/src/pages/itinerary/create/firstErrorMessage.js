// A field error can sit deep inside the places; its ref is a DOM node, not part of the error.
export const firstErrorMessage = (error) => {
  if (!error || typeof error !== "object") return undefined;
  if (typeof error.message === "string") return error.message;
  for (const [key, value] of Object.entries(error)) {
    if (key === "ref") continue;
    const message = firstErrorMessage(value);
    if (message) return message;
  }
  return undefined;
};
