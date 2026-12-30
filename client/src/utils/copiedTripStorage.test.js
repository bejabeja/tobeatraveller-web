import { clearCopiedTrip, draftOfTrip, latestCopiedTrip, readCopiedTrip, saveCopiedTrip } from "./copiedTripStorage";
import { clearAllItineraryDrafts } from "./itineraryDraftStorage";

const route = (title) => draftOfTrip({ title, tripTotalDays: 3, places: [{ name: "Oviedo", dayNumber: 1, latitude: "43.3", longitude: "-5.8" }] });

beforeEach(() => localStorage.clear());
afterEach(() => jest.useRealTimers());

it("keeps a copy of each route, and tells which was changed last", () => {
  jest.useFakeTimers({ now: new Date("2026-12-01") });
  saveCopiedTrip("r1", route("Asturias"));
  jest.setSystemTime(new Date("2026-12-02"));
  saveCopiedTrip("r2", route("Algarve"));

  expect(readCopiedTrip("r1").values.title).toBe("Asturias");
  expect(latestCopiedTrip()).toMatchObject({ tripId: "r2", draft: { values: { title: "Algarve" } } });
});

it("takes off the device the ones left for more than a month", () => {
  jest.useFakeTimers({ now: new Date("2026-10-01") });
  saveCopiedTrip("r1", route("Asturias"));
  jest.setSystemTime(new Date("2026-12-01"));

  expect(latestCopiedTrip()).toBeNull();
  expect(localStorage).toHaveLength(0);
});

it("leaves none after signing out", () => {
  saveCopiedTrip("r1", route("Asturias"));

  clearAllItineraryDrafts();

  expect(latestCopiedTrip()).toBeNull();
});

it("forgets one without touching the others", () => {
  saveCopiedTrip("r1", route("Asturias"));
  saveCopiedTrip("r2", route("Algarve"));

  clearCopiedTrip("r2");

  expect(latestCopiedTrip().tripId).toBe("r1");
});

it("has every day of the route, also the ones without stops", () => {
  expect(route("Asturias").days).toEqual([1, 2, 3]);
});
