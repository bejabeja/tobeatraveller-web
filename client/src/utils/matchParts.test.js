import { matchParts } from "./matchParts";

describe("matchParts", () => {
  it("finds what was typed whatever its accents and capitals, and keeps the text as it was", () => {
    expect(matchParts("Aínsa, España", "ainsa")).toEqual(["", "Aínsa", ", España"]);
    expect(matchParts("Costa de Málaga", "MALA")).toEqual(["Costa de ", "Mála", "ga"]);
  });

  it("marks nothing when it is not there or nothing was typed", () => {
    expect(matchParts("Asturias", "pir")).toEqual(["Asturias", "", ""]);
    expect(matchParts("Asturias", " ")).toEqual(["Asturias", "", ""]);
  });
});
