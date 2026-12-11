// The OpenMapTiles vector schema carries the local name in `name` and a name
// per language in `name:<code>` (es, fr, de and it among them); the default
// style prefers the local name ("Ísland", "Norge"). Labels go in the viewer's
// language, then English, then the local name.
export const basemapLabelField = (language) => {
  const languageCode = (language || "en").split("-")[0];
  return ["coalesce", ["get", `name:${languageCode}`], ["get", "name_en"], ["get", "name"]];
};
