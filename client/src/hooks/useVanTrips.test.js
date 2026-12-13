import { renderHook, waitFor } from "@testing-library/react";

jest.mock("../services/itineraries", () => ({ getItinerariesByFilters: jest.fn() }));

import { getItinerariesByFilters } from "../services/itineraries";
import { useVanTrips } from "./useVanTrips";

beforeEach(() => jest.clearAllMocks());

describe("useVanTrips", () => {
  // Regression: with no order given the newest trip in a vehicle came first, so a visitor opened the
  // home page on someone's "My trip to Switzerland" instead of an official route.
  it("asks for a few trips slept in a vehicle, the official routes first, and returns them", async () => {
    getItinerariesByFilters.mockResolvedValue({ itineraries: [{ id: "t1" }, { id: "t2" }] });

    const { result } = renderHook(() => useVanTrips());

    await waitFor(() => expect(result.current).toHaveLength(2));
    expect(getItinerariesByFilters).toHaveBeenCalledWith({ withVehicle: "true", sortBy: "official", limit: 3 });
  });

  it("returns none, without failing, when they cannot be loaded", async () => {
    getItinerariesByFilters.mockRejectedValue(new Error("down"));

    const { result } = renderHook(() => useVanTrips());

    await waitFor(() => expect(getItinerariesByFilters).toHaveBeenCalled());
    expect(result.current).toEqual([]);
  });
});
