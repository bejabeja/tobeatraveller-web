import { basemapLabelField } from "./basemapLabelField";

// Regression: country names in English ("Iceland", "Norway") whatever the language of the site.
describe("basemapLabelField", () => {
  it("names places in the viewer's language, then in English, then as written locally", () => {
    expect(basemapLabelField("es")).toEqual(["coalesce", ["get", "name:es"], ["get", "name_en"], ["get", "name"]]);
  });

  it("uses the language without its region", () => {
    expect(basemapLabelField("fr-FR")[1]).toEqual(["get", "name:fr"]);
  });

  it("falls back to English when no language is known yet", () => {
    expect(basemapLabelField(undefined)[1]).toEqual(["get", "name:en"]);
  });
});
