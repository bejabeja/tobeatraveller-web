import { act, renderHook, waitFor } from "@testing-library/react";

// The same objects on every render, as the store gives them: new ones would ask for the profile again each time.
const mockMe = { id: "me" };
const mockNone = [];
let mockMeData = mockMe;
let mockMeError = null;
let mockFollowersError = null;
const mockDispatch = jest.fn();
jest.mock("react-redux", () => ({ useSelector: (selector) => selector(), useDispatch: () => mockDispatch }));
jest.mock("../store/user/userInfoActions", () => ({ loadMyUserInfo: (id) => ({ type: "load my info", id }) }));
jest.mock("../store/auth/authSelectors", () => ({ selectAuthUser: () => mockMe, selectIsAuthenticated: () => true }));
jest.mock("../store/user/userInfoSelectors", () => ({
  selectMe: () => mockMeData,
  selectMeError: () => mockMeError,
  selectMyFollowersError: () => mockFollowersError,
  selectMyFollowingError: () => null,
  selectMeLoading: () => false,
  selectMyFollowers: () => mockNone,
  selectMyFollowing: () => mockNone,
  selectMyItineraries: () => mockNone,
  selectMyItinerariesError: () => null,
  selectMyItinerariesLoaded: () => true,
  selectMyItinerariesLoading: () => false,
}));
jest.mock("../services/users", () => ({ getUserById: jest.fn() }));
jest.mock("../services/itineraries", () => ({ getItinerariesByUserId: jest.fn() }));
jest.mock("../services/followers", () => ({ getAllFollowers: jest.fn(), getAllFollowing: jest.fn() }));

import { getUserById } from "../services/users";
import { getItinerariesByUserId } from "../services/itineraries";
import { getAllFollowers, getAllFollowing } from "../services/followers";
import { useProfileData } from "./useProfileData";

beforeEach(() => {
  jest.clearAllMocks();
  mockMeData = mockMe;
  mockMeError = null;
  mockFollowersError = null;
  getItinerariesByUserId.mockResolvedValue([]);
  getAllFollowers.mockResolvedValue([]);
  getAllFollowing.mockResolvedValue([{ id: "u3" }]);
});

describe("useProfileData: retry", () => {
  // Regression: a profile that failed to load could only be left, never asked for again.
  it("asks for someone else's profile again, and shows it once it loads", async () => {
    getUserById.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ id: "ana", username: "ana" });
    const { result } = renderHook(() => useProfileData("ana", { withFollows: true }));
    await waitFor(() => expect(result.current.error).toBeTruthy());

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.user).toEqual({ id: "ana", username: "ana" }));
    expect(result.current.error).toBeNull();
    expect(result.current.following).toEqual([{ id: "u3" }]);
    expect(getUserById).toHaveBeenCalledTimes(2);
  });

  // Regression: on retry the followers stayed marked as loaded, so the empty list showed before the answer.
  it("shows the followers as loading again while a retry is on its way", async () => {
    getUserById.mockRejectedValueOnce(new Error("offline")).mockReturnValueOnce(new Promise(() => {}));
    const { result } = renderHook(() => useProfileData("ana", { withFollows: true }));
    await waitFor(() => expect(result.current.error).toBeTruthy());

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.error).toBeNull());
    expect(result.current.loadingFollowers).toBe(true);
    expect(result.current.loadingFollowing).toBe(true);
  });

  // Regression: following someone from the list refreshes userMe, which reran the load and
  // replaced the whole list with a skeleton.
  it("keeps the followers on screen when the load runs again for the same profile", async () => {
    getUserById.mockResolvedValue({ id: "ana", username: "ana" });
    const { result } = renderHook(() => useProfileData("ana", { withFollows: true }));
    await waitFor(() => expect(result.current.loadingFollowers).toBe(false));

    act(() => result.current.retry());

    expect(result.current.loadingFollowers).toBe(false);
    await waitFor(() => expect(getUserById).toHaveBeenCalledTimes(2));
  });
});

describe("useProfileData: your own profile", () => {
  // Regression: it stayed in grey boxes for ever, with no way to ask again.
  it("says it could not load, and loads everything of yours again on retry", () => {
    mockMeData = null;
    mockMeError = "offline";
    const { result } = renderHook(() => useProfileData("me"));
    expect(result.current.error).toBeTruthy();

    act(() => result.current.retry());

    expect(mockDispatch).toHaveBeenCalledWith({ type: "load my info", id: "me" });
  });

  it("keeps showing what it had when only a refresh failed", () => {
    mockMeError = "offline";
    const { result } = renderHook(() => useProfileData("me"));

    expect(result.current.error).toBeNull();
    expect(result.current.user).toBe(mockMe);
  });

  // Regression: followers that failed to load read as having none.
  it("says the followers could not load, only where they are shown", () => {
    mockFollowersError = "offline";

    expect(renderHook(() => useProfileData("me", { withFollows: true })).result.current.error).toBeTruthy();
    expect(renderHook(() => useProfileData("me")).result.current.error).toBeNull();
  });
});
