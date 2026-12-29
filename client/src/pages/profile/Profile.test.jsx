import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let mockIsMyProfile = true;
let mockTrips;
let mockTripsLoaded = true;
let mockTripsError = null;
let mockProfileError = null;
let mockIsBlocked = false;
const mockToggleBlock = jest.fn();
const mockDispatch = jest.fn();

jest.mock("react-redux", () => ({ useSelector: () => ({ id: "user-1" }), useDispatch: () => mockDispatch }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }),
}));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock("../../hooks/useProfileData", () => ({
  useProfileData: () => ({
    user: { id: "user-1", username: "jane", followingListIds: [], followersListIds: [] },
    itineraries: mockTrips,
    loadingUser: false, error: mockProfileError, retry: jest.fn(), isMyProfile: mockIsMyProfile, loadingItineraries: false, itinerariesLoaded: mockTripsLoaded, itinerariesError: mockTripsError, isAuthenticated: true,
  }),
}));
jest.mock("../../hooks/useFollow", () => ({ useFollow: () => ({ isFollowing: false, toggleFollow: jest.fn(), isLoadingFollow: false }) }));
jest.mock("../../hooks/useBlock", () => ({ useBlock: () => ({ isBlocked: mockIsBlocked, isLoadingBlock: false, toggleBlock: mockToggleBlock }) }));
jest.mock("../../hooks/useUserPassport", () => ({ useUserPassport: () => ({ passport: null }) }));
jest.mock("../explore/RouteRow", () => ({ __esModule: true, default: ({ route, showVisibility }) => <li>trip:{route.title}{showVisibility && (route.isPublic ? " public" : " private")}</li> }));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: jest.fn() }));
jest.mock("../../hooks/useSavedTrips", () => ({ useSavedTrips: jest.fn() }));
jest.mock("../../services/referral", () => ({ getMyReferralInfo: jest.fn().mockResolvedValue({ referralCode: "jane" }) }));
jest.mock("../../components/recap/RecapBanner", () => ({ __esModule: true, default: () => null }));
jest.mock("../../store/user/userInfoActions", () => ({ setUserInfoItineraries: () => "load-my-trips" }));
jest.mock("../../components/seo/JsonLd", () => ({ __esModule: true, default: () => null }));

const NORWAY = { id: "trip-1", title: "Norway", isPublic: true };

import { useSavedTrips } from "../../hooks/useSavedTrips";
import Profile from "./Profile";

const renderProfile = () => render(<MemoryRouter><Profile /></MemoryRouter>);

describe("Profile trips", () => {
  beforeEach(() => {
    mockIsMyProfile = true;
    mockTrips = [NORWAY];
    mockTripsLoaded = true;
    mockTripsError = null;
    mockDispatch.mockClear();
    useSavedTrips.mockReturnValue({ trips: [{ id: "saved-1", title: "Lofoten" }], loading: false, error: false });
  });

  it("shows the owner all their trips in one list, saying which are private", () => {
    mockTrips = [NORWAY, { id: "trip-2", title: "Home", isPublic: false }];
    renderProfile();

    expect(screen.getByText("trip:Norway public")).toBeInTheDocument();
    expect(screen.getByText("trip:Home private")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });

  it("shows under them the ones saved from others, only when there are any", () => {
    const { unmount } = renderProfile();
    expect(screen.getByText("trip:Lofoten")).toBeInTheDocument();
    unmount();

    useSavedTrips.mockReturnValue({ trips: [], loading: false, error: false });
    renderProfile();
    expect(screen.queryByRole("heading", { name: "profile.savedTrips" })).not.toBeInTheDocument();
  });

  // Regression: when they could not be loaded it only said so, with no way to ask again.
  it("asks again for the saved trips when they could not be loaded", () => {
    const retry = jest.fn();
    useSavedTrips.mockReturnValue({ trips: [], loading: false, error: true, retry });
    renderProfile();

    fireEvent.click(screen.getByRole("button", { name: "common.retry" }));

    expect(retry).toHaveBeenCalledTimes(1);
  });

  // Regression: a failed load looked like having no trips at all.
  it("says the trips could not be loaded and offers to try again", () => {
    mockTripsError = "Network error";
    renderProfile();

    fireEvent.click(screen.getByRole("button", { name: "common.retry" }));

    expect(screen.getByText("profile.tripsLoadError")).toBeInTheDocument();
    expect(mockDispatch).toHaveBeenCalledWith("load-my-trips");
  });

  it("offers the first trip, with AI or by hand, instead of sharing an empty profile", () => {
    mockTrips = [];
    renderProfile();

    expect(screen.getByText("profile.firstTripTitle")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "itinerary.planWithAIGo" })).toHaveAttribute("href", "/create-itinerary");
    expect(screen.getByRole("link", { name: "profile.byHand" })).toHaveAttribute("href", "/create-itinerary");
    expect(screen.queryByRole("button", { name: "profile.shareMine" })).not.toBeInTheDocument();
    // Nor a row of zeros.
    expect(screen.queryByText("profile.tripsWord")).not.toBeInTheDocument();
  });

  it("offers to write about them while they have said nothing", () => {
    renderProfile();

    expect(screen.getByRole("link", { name: "profile.addBio" })).toHaveAttribute("href", "/profile/edit/user-1");
  });

  // A "0" that then jumps to the real count would read as a bug, and so would offering the first trip.
  it("shows a dash for the owner's trips until they have loaded", () => {
    mockTrips = [];
    mockTripsLoaded = false;
    renderProfile();

    expect(screen.getByText("profile.tripsWord")).toHaveTextContent("–");
    expect(screen.queryByText("profile.firstTripTitle")).not.toBeInTheDocument();
  });

  // Saved trips are private: a visitor gets neither the tab nor the fetch.
  it("shows a visitor only the trips, without the saved tab", () => {
    mockIsMyProfile = false;
    renderProfile();

    expect(screen.getByText(/trip:Norway/)).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(useSavedTrips).toHaveBeenCalledWith(false);
  });

  describe("copying the profile link", () => {
    beforeEach(() => {
      Object.assign(navigator, { clipboard: { writeText: jest.fn().mockResolvedValue() } });
    });

    // Regression: it copied /profile/<internal id>, with no invite code, so
    // someone signing up from your profile didn't count as invited by you.
    it("copies your profile by name, with your invite code", async () => {
      renderProfile();
      await waitFor(() => expect(jest.requireMock("../../services/referral").getMyReferralInfo).toHaveBeenCalled());
      await act(async () => {});

      fireEvent.click(screen.getByRole("button", { name: "profile.shareMine" }));

      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(`${window.location.origin}/@jane?ref=jane`);
    });

    it("copies someone else's profile by name, without any code", () => {
      mockIsMyProfile = false;
      renderProfile();

      fireEvent.click(screen.getByRole("button", { name: "profile.shareProfile" }));

      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(`${window.location.origin}/@jane`);
    });
  });
});

describe("Profile of a person the viewer has blocked", () => {
  beforeEach(() => {
    mockIsMyProfile = false;
    mockIsBlocked = true;
    mockToggleBlock.mockClear();
  });

  afterEach(() => {
    mockIsMyProfile = true;
    mockIsBlocked = false;
  });

  it("offers to unblock instead of follow", () => {
    renderProfile();

    expect(screen.queryByRole("button", { name: "profile.follow" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "block.unblockButton" }));

    expect(mockToggleBlock).toHaveBeenCalledTimes(1);
  });
});

describe("Report and block on someone else's profile", () => {
  beforeEach(() => {
    mockIsMyProfile = false;
    mockIsBlocked = false;
    mockToggleBlock.mockClear();
  });

  afterEach(() => {
    mockIsMyProfile = true;
  });

  // Regression: two icon-only buttons next to "Follow", the "no" sign meaning nothing without its name.
  it("keeps them in the more options menu, each with its name", () => {
    renderProfile();

    expect(screen.queryByRole("menuitem", { name: "block.button" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "common.moreOptions" }));

    expect(screen.getByRole("menuitem", { name: "report.button" })).toHaveTextContent("report.button");
    expect(screen.getByRole("menuitem", { name: "block.button" })).toHaveTextContent("block.button");
  });

  it("asks before blocking from the menu", () => {
    renderProfile();
    fireEvent.click(screen.getByRole("button", { name: "common.moreOptions" }));

    fireEvent.click(screen.getByRole("menuitem", { name: "block.button" }));

    expect(screen.getByText("block.confirmDesc")).toBeInTheDocument();
    expect(mockToggleBlock).not.toHaveBeenCalled();
  });

  it("offers only to report someone already blocked, as unblocking sits in place of follow", () => {
    mockIsBlocked = true;
    renderProfile();

    fireEvent.click(screen.getByRole("button", { name: "common.moreOptions" }));

    expect(screen.getByRole("menuitem", { name: "report.button" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "block.button" })).not.toBeInTheDocument();
    mockIsBlocked = false;
  });
});

describe("Profile that cannot be shown", () => {
  afterEach(() => { mockProfileError = null; });

  // Regression: a profile that no longer exists offered "try again", which could never work.
  it("says a profile that does not exist was not found, without offering to try again", () => {
    mockProfileError = Object.assign(new Error("User not found"), { status: 404 });
    renderProfile();

    expect(screen.getByText("errors.profileUnavailable")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "common.retry" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "errors.seeRoutes" })).toHaveAttribute("href", "/explore");
  });

  it("offers to try again when the profile could not be loaded", () => {
    mockProfileError = Object.assign(new Error("offline"), { status: 503 });
    renderProfile();

    expect(screen.getByText("errors.profileLoad")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "common.retry" })).toBeInTheDocument();
  });
});
