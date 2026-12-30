import { tripLines } from "./tripLines";

const SEVILLA = [37.39, -5.99];
const RONDA = [36.74, -5.16];
const MALAGA = [36.72, -4.42];
const ROAD_TO_RONDA = [[37.3, -5.9], [36.8, -5.2]];

it("goes by the road where it is known, and straight where it is not", () => {
  const lines = tripLines([
    { position: SEVILLA, road: null },
    { position: RONDA, road: ROAD_TO_RONDA },
    { position: MALAGA, road: null },
  ]);

  expect(lines.roadLines).toEqual([[SEVILLA, ...ROAD_TO_RONDA, RONDA]]);
  expect(lines.straightLines).toEqual([[RONDA, MALAGA]]);
});

it("leaves out the road to the first stop of a day, which comes from the day before", () => {
  expect(tripLines([{ position: RONDA, road: ROAD_TO_RONDA }])).toEqual({ roadLines: [], straightLines: [] });
});

it("joins the stops with straight lines while the roads have not come", () => {
  expect(tripLines([{ position: SEVILLA }, { position: RONDA }])).toEqual({ roadLines: [], straightLines: [[SEVILLA, RONDA]] });
});
