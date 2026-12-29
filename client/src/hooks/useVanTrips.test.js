import { act, renderHook, waitFor } from "@testing-library/react";

let mockLanguage = "es";
jest.mock("react-i18next", () => ({ useTranslation: () => ({ i18n: { language: mockLanguage } }) }));
jest.mock("../services/itineraries", () => ({ getItinerariesByFilters: jest.fn() }));

import { getItinerariesByFilters } from "../services/itineraries";
import { useVanTrips } from "./useVanTrips";

beforeEach(() => {
  jest.clearAllMocks();
  mockLanguage = "es";
  getItinerariesByFilters.mockResolvedValue({ itineraries: [{ id: "t1" }, { id: "t2" }] });
});

describe("useVanTrips", () => {
  // Regression: with no order given the newest trip in a vehicle came first, so a visitor opened the
  // home page on someone's "My trip to Switzerland" instead of an official route.
  it("asks for a few trips slept in a vehicle, the official routes first, and returns them", async () => {
    const { result } = renderHook(() => useVanTrips());

    await waitFor(() => expect(result.current.trips).toHaveLength(2));
    expect(getItinerariesByFilters).toHaveBeenCalledWith({ withVehicle: "true", sortBy: "official", limit: 6 });
  });

  // Regression: a failed request looked like a site with no trips at all, and could not be asked again.
  it("says they could not be loaded, and brings them when asked again", async () => {
    getItinerariesByFilters.mockRejectedValueOnce(new Error("down"));
    const { result } = renderHook(() => useVanTrips());
    await waitFor(() => expect(result.current.hasError).toBe(true));

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.trips).toHaveLength(2));
    expect(result.current.hasError).toBe(false);
  });

  // Regression: after switching language the home page kept the official routes in the old one.
  it("asks again in a new language", async () => {
    const { result, rerender } = renderHook(() => useVanTrips());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    mockLanguage = "en";
    rerender();

    await waitFor(() => expect(getItinerariesByFilters).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });
});
