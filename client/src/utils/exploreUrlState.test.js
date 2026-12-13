import { exploreDestinationPath, exploreSearchParamsFromState, exploreStateFromSearchParams } from "./exploreUrlState";

const parse = (query) => exploreStateFromSearchParams(new URLSearchParams(query));

describe("Explore state in the address", () => {
  it("restores the filters and the sort a person left the page with", () => {
    const state = { filters: { withVehicle: "true", query: "Lisbon", category: "family", vehicleType: "motorhome", budgetMax: "500", travelersCount: "couple" }, sortBy: "cheapest" };

    const restored = exploreStateFromSearchParams(exploreSearchParamsFromState(state));

    expect(restored).toEqual(state);
  });

  it("ignores a link to a category that no longer exists", () => {
    expect(parse("category=roadtrip").filters).toEqual({ withVehicle: "true" });
  });

  it("ignores an old link to a category Explore no longer offers", () => {
    expect(parse("category=party").filters).toEqual({ withVehicle: "true" });
  });

  it("ignores a kind of van it does not know", () => {
    expect(parse("vehicle=yacht").filters).toEqual({ withVehicle: "true" });
  });

  // Regression: Explore opened on "All", with trips of every kind before the routes in a vehicle.
  it("opens on the trips in a vehicle when the address says nothing", () => {
    expect(parse("").filters).toEqual({ withVehicle: "true" });
  });

  it("keeps every trip in the address when someone turned the van filter off, so going back finds it so", () => {
    const state = { filters: {}, sortBy: "featured" };

    expect(exploreSearchParamsFromState(state).toString()).toBe("trips=all");
    expect(exploreStateFromSearchParams(exploreSearchParamsFromState(state))).toEqual(state);
  });

  it("keeps the van view out of the address, as the default", () => {
    expect(exploreSearchParamsFromState({ filters: { withVehicle: "true" }, sortBy: "featured" }).toString()).toBe("");
  });

  it("keeps the name /explore?location=... already had for the place", () => {
    expect(parse("location=Lisbon").filters).toEqual({ withVehicle: "true", query: "Lisbon" });
  });

  it("leaves the address clean when nothing is filtered and the sort is the default", () => {
    const searchParams = exploreSearchParamsFromState({ filters: { query: "", category: "", withVehicle: "true" }, sortBy: "featured" });

    expect(searchParams.toString()).toBe("");
  });

  it("keeps the most recent order in the address, now that the featured one is the default", () => {
    const state = { filters: { withVehicle: "true" }, sortBy: "recent" };

    expect(exploreSearchParamsFromState(state).toString()).toBe("sort=recent");
    expect(exploreStateFromSearchParams(exploreSearchParamsFromState(state))).toEqual(state);
  });

  it("ignores values that cannot be a filter instead of sending them to the API", () => {
    const { filters, sortBy } = parse("category=nope&budgetMin=abc&durationMax=-3&travelers=crowd&sort=random");

    expect(filters).toEqual({ withVehicle: "true" });
    expect(sortBy).toBe("featured");
  });

  it("keeps what else the address carries and replaces what it wrote before", () => {
    const current = new URLSearchParams("utm_source=newsletter&category=relax&sort=liked");

    const searchParams = exploreSearchParamsFromState({ filters: { category: "culture", withVehicle: "true" }, sortBy: "featured" }, current);

    expect(searchParams.toString()).toBe("utm_source=newsletter&category=culture");
  });
});

// Regression: a map pin counting every trip of a place opened Explore on the trips in a vehicle only, with fewer or none.
describe("exploreDestinationPath", () => {
  it("opens the place with every trip, as many as the map counted", () => {
    const path = exploreDestinationPath("Lisboa e Vale do Tejo");

    expect(parse(path.split("?")[1]).filters).toEqual({ query: "Lisboa e Vale do Tejo" });
  });
});
