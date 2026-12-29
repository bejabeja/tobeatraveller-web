import { normalizeSearchText } from "@tobeatraveller/shared";

// A text split around what was searched, whatever its accents and capitals: ["", "Astur", "ias"].
export const matchParts = (text, query) => {
  const wanted = normalizeSearchText(query.trim());
  // Letter by letter, so a position found without accents is the same one in the text.
  const letters = [...text];
  const plain = letters.map((letter) => normalizeSearchText(letter).charAt(0) || " ").join("");
  const start = wanted ? plain.indexOf(wanted) : -1;
  if (start === -1) return [text, "", ""];
  const end = start + wanted.length;
  return [letters.slice(0, start), letters.slice(start, end), letters.slice(end)].map((part) => part.join(""));
};
