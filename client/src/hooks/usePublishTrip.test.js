import { act, renderHook } from "@testing-library/react";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { error: jest.fn() } }));
jest.mock("../services/itinerary", () => ({ setItineraryVisibility: jest.fn() }));
const mockDispatch = jest.fn();
jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch, useSelector: (selector) => selector() }));
jest.mock("../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "user-1" }) }));
jest.mock("../store/user/userInfoActions", () => ({
  setUserInfo: (id) => ({ type: "load-me", id }),
  setUserInfoItineraries: () => ({ type: "load-my-trips" }),
}));

import toast from "react-hot-toast";
import { setItineraryVisibility } from "../services/itinerary";
import { usePublishTrip } from "./usePublishTrip";

// A trip saved as private sent its owner to the whole form to make it public: now one tap does it.
describe("usePublishTrip", () => {
  beforeEach(() => jest.clearAllMocks());

  it("makes the trip public and tells the page it is", async () => {
    setItineraryVisibility.mockResolvedValue({ isPublic: true });
    const onPublished = jest.fn();
    const { result } = renderHook(() => usePublishTrip("trip-1", onPublished));

    await act(async () => { await result.current.publish(); });

    expect(setItineraryVisibility).toHaveBeenCalledWith("trip-1", true);
    expect(onPublished).toHaveBeenCalled();
    expect(result.current.isPublishing).toBe(false);
  });

  // Regression: the profile kept showing the trip as private until it was loaded again.
  it("refreshes the person's own trips once it is published", async () => {
    setItineraryVisibility.mockResolvedValue({ isPublic: true });
    const { result } = renderHook(() => usePublishTrip("trip-1", jest.fn()));

    await act(async () => { await result.current.publish(); });

    expect(mockDispatch).toHaveBeenCalledWith({ type: "load-me", id: "user-1" });
    expect(mockDispatch).toHaveBeenCalledWith({ type: "load-my-trips" });
  });

  it("says it could not be published, and leaves the trip as it was", async () => {
    setItineraryVisibility.mockRejectedValue(new Error("network down"));
    const onPublished = jest.fn();
    const { result } = renderHook(() => usePublishTrip("trip-1", onPublished));

    await act(async () => { await result.current.publish(); });

    expect(onPublished).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });
});
