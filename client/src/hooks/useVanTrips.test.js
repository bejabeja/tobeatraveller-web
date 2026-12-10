import { renderHook, waitFor } from "@testing-library/react";

jest.mock("../services/itineraries", () => ({ getItinerariesByFilters: jest.fn() }));

import { getItinerariesByFilters } from "../services/itineraries";
import { useVanTrips } from "./useVanTrips";

beforeEach(() => jest.clearAllMocks());

describe("useVanTrips", () => {
  it("asks only for the trips made by van, a few of them, and returns them", async () => {
    getItinerariesByFilters.mockResolvedValue({ itineraries: [{ id: "t1" }, { id: "t2" }] });

    const { result } = renderHook(() => useVanTrips());

    await waitFor(() => expect(result.current).toHaveLength(2));
    expect(getItinerariesByFilters).toHaveBeenCalledWith({ byVan: "true", limit: 3 });
  });

  it("returns none, without failing, when they cannot be loaded", async () => {
    getItinerariesByFilters.mockRejectedValue(new Error("down"));

    const { result } = renderHook(() => useVanTrips());

    await waitFor(() => expect(getItinerariesByFilters).toHaveBeenCalled());
    expect(result.current).toEqual([]);
  });
});
