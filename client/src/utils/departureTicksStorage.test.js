import { clearDepartureTicks, readDepartureTicks, saveDepartureTicks } from "./departureTicksStorage";

const DAY = 86400000;
const NOW = Date.UTC(2026, 11, 30);

describe("departureTicksStorage", () => {
  beforeEach(() => localStorage.clear());

  it("finds what was ticked", () => {
    saveDepartureTicks([0, 4], NOW);

    expect(readDepartureTicks(NOW + 30 * DAY)).toEqual([0, 4]);
  });

  it("takes what is over 30 days old off the device, as the privacy policy says", () => {
    saveDepartureTicks([0, 4], NOW);

    expect(readDepartureTicks(NOW + 31 * DAY)).toEqual([]);
    expect(localStorage).toHaveLength(0);
  });

  it("starts afresh from something damaged", () => {
    localStorage.setItem("departure-checklist", "{");

    expect(readDepartureTicks()).toEqual([]);
    expect(localStorage).toHaveLength(0);
  });

  it("keeps nothing once everything is unticked or cleared", () => {
    saveDepartureTicks([1]);
    saveDepartureTicks([]);
    expect(localStorage).toHaveLength(0);

    saveDepartureTicks([1]);
    clearDepartureTicks();
    expect(localStorage).toHaveLength(0);
  });
});
