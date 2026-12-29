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
import { useTripVisibility } from "./useTripVisibility";

// A trip saved as private sent its owner to the whole form to make it public: now one tap does it.
describe("useTripVisibility", () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([true, false])("changes who sees the trip (public: %s) and tells the page", async (isPublic) => {
    setItineraryVisibility.mockResolvedValue({ isPublic });
    const onChanged = jest.fn();
    const { result } = renderHook(() => useTripVisibility("trip-1", onChanged));

    await act(async () => { await result.current.setPublic(isPublic); });

    expect(setItineraryVisibility).toHaveBeenCalledWith("trip-1", isPublic);
    expect(onChanged).toHaveBeenCalledWith(isPublic);
    expect(result.current.isChanging).toBe(false);
  });

  // Regression: the profile kept showing the trip as private until it was loaded again.
  it("refreshes the person's own trips once it has changed", async () => {
    setItineraryVisibility.mockResolvedValue({ isPublic: true });
    const { result } = renderHook(() => useTripVisibility("trip-1", jest.fn()));

    await act(async () => { await result.current.setPublic(true); });

    expect(mockDispatch).toHaveBeenCalledWith({ type: "load-me", id: "user-1" });
    expect(mockDispatch).toHaveBeenCalledWith({ type: "load-my-trips" });
  });

  it("says it could not be changed, and leaves the trip as it was", async () => {
    setItineraryVisibility.mockRejectedValue(new Error("network down"));
    const onChanged = jest.fn();
    const { result } = renderHook(() => useTripVisibility("trip-1", onChanged));

    await act(async () => { await result.current.setPublic(true); });

    expect(onChanged).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });
});
