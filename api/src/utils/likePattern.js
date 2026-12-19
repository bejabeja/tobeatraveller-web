// A LIKE pattern that finds the text anywhere, with "%", "_" and the escape character
// itself taken as typed: otherwise a search for "%" matches everything.
export const containsPattern = (text) => `%${String(text).replace(/[\\%_]/g, '\\$&')}%`;
