import { lastDayOf } from "./lastDayOf";

describe("lastDayOf", () => {
  // Regression: in Spain, a week from 26 March 2027 ended on the 31st, as the clocks change on the 28th.
  it("counts every day of a trip across the change to summer time", () => {
    expect(lastDayOf("2027-03-26", 7)).toBe("2027-04-01");
  });

  it("is the same day for a trip of one day", () => {
    expect(lastDayOf("2027-07-10", 1)).toBe("2027-07-10");
  });
});
