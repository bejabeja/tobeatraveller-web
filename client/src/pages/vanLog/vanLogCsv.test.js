import { buildVanLogCsv } from "./vanLogCsv";

const csvRowOf = (entry) => buildVanLogCsv([entry], (key) => key, (category) => category).split("\n")[1];

describe("buildVanLogCsv", () => {
  it("writes an expense as a row, quoting what has commas", () => {
    const row = csvRowOf({
      entryDate: "2026-12-10", category: "fuel", title: "Gasolina, Sagres", amount: 45.5, currency: "EUR", itinerary: { title: "Algarve" },
    });

    expect(row).toBe('2026-12-10,fuel,"Gasolina, Sagres",45.5,EUR,,,,,Algarve');
  });

  // Regression: the title of a trip copied from someone else could run as a formula on opening the file.
  it.each(["=1+1", "+1", "-1", "@SUM(A1)"])("keeps %s as text, not as a formula", (title) => {
    expect(csvRowOf({ category: "fuel", itinerary: { title } })).toBe(`,fuel,,,,,,,,'${title}`);
  });
});
