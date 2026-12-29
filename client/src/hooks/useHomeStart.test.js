import { renderHook } from "@testing-library/react";

let mockToday;
let mockVan;
let mockTrips;
let mockLoaded;
let mockError;
jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("./useVanToday", () => ({ useVanToday: () => mockToday }));
jest.mock("./useVanStatus", () => ({ useVanStatus: () => mockVan }));
jest.mock("../store/user/userInfoSelectors", () => ({
  selectMyItineraries: () => mockTrips,
  selectMyItinerariesLoaded: () => mockLoaded,
  selectMyItinerariesError: () => mockError,
}));

import { useHomeStart } from "./useHomeStart";

const start = () => renderHook(() => useHomeStart()).result.current;

beforeEach(() => {
  mockToday = { loading: false, summary: { monthTotals: [], allTotals: [] } };
  mockVan = { vehicleData: { vehicle: null }, levels: null };
  mockTrips = [];
  mockLoaded = true;
  mockError = null;
});

it("is starting out who has no expenses, no trip and no van", () => {
  expect(start()).toMatchObject({ isStarting: true, hasTrip: false, hasVan: false });
});

it("is not starting out who spent something, even if not this month", () => {
  mockToday.summary.allTotals = [{ currency: "EUR", total: 20 }];

  expect(start().isStarting).toBe(false);
});

it("is not starting out who has done every step without spending anything yet", () => {
  mockTrips = [{ id: "t1" }];
  mockVan = { vehicleData: { vehicle: { name: "Van" } } };

  expect(start().isStarting).toBe(false);
});

it("is not known while the trips or the van are on their way", () => {
  mockLoaded = false;
  expect(start().isStarting).toBeUndefined();

  mockLoaded = true;
  mockVan = { vehicleData: undefined };
  expect(start().isStarting).toBeUndefined();
});

it("does not ask for what could not be loaded, since they may have it", () => {
  mockLoaded = false;
  mockError = "down";
  mockVan = { vehicleData: null };

  expect(start().isStarting).toBe(false);
});

it("does not take expenses that could not be loaded for none", () => {
  mockToday.summary = { monthTotals: null, allTotals: null };

  expect(start().isStarting).toBe(false);
});
