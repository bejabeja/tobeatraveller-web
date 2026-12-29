import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let mockAuthenticated;
let mockMe;
let mockFeed;
let mockFeedFailed;
let mockStart;
let mockVanTrips;
const mockRetry = jest.fn();
const mockDispatch = jest.fn(() => Promise.resolve());

jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch, useSelector: (selector) => selector() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "en" } }) }));
jest.mock("../../store/auth/authSelectors.js", () => ({ selectIsAuthenticated: () => mockAuthenticated }));
jest.mock("../../store/user/userInfoSelectors.js", () => ({ selectMe: () => mockMe }));
jest.mock("../../hooks/useHomeStart.js", () => ({ useHomeStart: () => mockStart }));
jest.mock("../../hooks/useVanTrips.js", () => ({ useVanTrips: () => mockVanTrips }));
jest.mock("../../components/landing/Landing.jsx", () => () => <div>landing</div>);
jest.mock("../../components/home/HomeGreeting.jsx", () => () => null);
jest.mock("../../components/home/NextTrip.jsx", () => () => <div>next-trip</div>);
jest.mock("../../components/home/FirstSteps.jsx", () => () => <div>first-steps</div>);
jest.mock("../../components/home/VanToday.jsx", () => () => <div>van-today</div>);
jest.mock("../../components/installApp/InstallAppCard.jsx", () => () => null);
jest.mock("../../components/LoadingButton.jsx", () => () => null);
jest.mock("../../components/itineraries/ItinerariesSection.jsx", () => ({ itineraries, isLoading }) => (
  <div>{isLoading ? "skeleton" : `trips:${itineraries.map((trip) => trip.title).join(",")}`}</div>
));
jest.mock("../../utils/constants/constants.js", () => ({ FEATURES: { SHOW_HOME_STATS: false } }));
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("@tobeatraveller/shared/src/utils/homeTab.js"),
  initFeed: () => "init-feed",
  initStats: () => "init-stats",
  selectFeed: () => mockFeed,
  selectFeedFailed: () => mockFeedFailed,
  selectFeedLoading: () => false,
  selectFeedLoadingMore: () => false,
  selectFeedPage: () => 1,
  selectFeedTotalPages: () => 1,
  selectStats: () => ({}),
}));

import Home from "./Home";

const renderHome = () => render(<MemoryRouter><Home /></MemoryRouter>);

beforeEach(() => {
  jest.clearAllMocks();
  mockAuthenticated = true;
  mockMe = { id: "u1", followingListIds: [] };
  mockFeed = [];
  mockFeedFailed = false;
  mockStart = { isStarting: false };
  mockVanTrips = { trips: [{ id: "v1", title: "Costa portuguesa" }], isLoading: false, hasError: false, retry: mockRetry };
});

describe("Home for someone signed in", () => {
  it("starts with their next trip and their van, and then the van routes with a way to all of them", () => {
    renderHome();

    expect(screen.getByText("next-trip")).toBeInTheDocument();
    expect(screen.getByText("van-today")).toBeInTheDocument();
    expect(screen.getByText("trips:Costa portuguesa")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "home.seeAll" })).toHaveAttribute("href", "/explore");
  });

  it("guides who is starting out instead of showing figures at zero", () => {
    mockStart = { isStarting: true, hasTrip: false, hasVan: false };

    renderHome();

    expect(screen.getByText("first-steps")).toBeInTheDocument();
    expect(screen.queryByText("van-today")).not.toBeInTheDocument();
    expect(screen.getByText("home.inspiringTrips")).toBeInTheDocument();
  });

  it("shows neither until it is known which one it is", () => {
    mockStart = { isStarting: undefined };

    renderHome();

    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("first-steps")).not.toBeInTheDocument();
    expect(screen.queryByText("van-today")).not.toBeInTheDocument();
  });

  it("says the routes could not be loaded and asks again, instead of showing none", () => {
    mockVanTrips = { trips: [], isLoading: false, hasError: true, retry: mockRetry };
    renderHome();

    fireEvent.click(screen.getByRole("button", { name: "explore.tryAgain" }));

    expect(mockRetry).toHaveBeenCalled();
    expect(screen.queryByText("trips:")).not.toBeInTheDocument();
  });

  // Regression: Home opened on "Following", where most of the official routes are in English;
  // for the launch in Spain it opens on discovering, with the routes in Spanish first.
  it("opens on discovering, and shows the trips of who they follow when they choose that tab", () => {
    mockFeed = [{ id: "s1", title: "De alguien que sigo" }];
    renderHome();
    expect(screen.queryByText("trips:De alguien que sigo")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "home.tabFollowing" }));

    expect(screen.getByText("trips:De alguien que sigo")).toBeInTheDocument();
  });

  it("leads to people when they follow nobody", () => {
    renderHome();

    fireEvent.click(screen.getByRole("button", { name: "home.tabFollowing" }));

    expect(screen.getByText("home.notFollowing")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "home.seePeople" })).toHaveAttribute("href", "/explore/people");
  });

  // Regression: a feed that could not be loaded looked like following nobody.
  it("says the trips of who they follow could not be loaded, and asks again", () => {
    mockFeedFailed = true;
    renderHome();
    fireEvent.click(screen.getByRole("button", { name: "home.tabFollowing" }));
    mockDispatch.mockClear();

    fireEvent.click(screen.getByRole("button", { name: "explore.tryAgain" }));

    expect(mockDispatch).toHaveBeenCalledWith("init-feed");
    expect(screen.queryByText("home.notFollowing")).not.toBeInTheDocument();
  });

  it("does not say they follow nobody when those they follow have no trips yet", () => {
    mockMe = { id: "u1", followingListIds: ["u2"] };
    renderHome();

    fireEvent.click(screen.getByRole("button", { name: "home.tabFollowing" }));

    expect(screen.getByText("home.noFeedTrips")).toBeInTheDocument();
    expect(screen.queryByText("home.notFollowing")).not.toBeInTheDocument();
  });
});

describe("Home for a visitor", () => {
  it("is the landing, without asking for the shelves of whoever is in", () => {
    mockAuthenticated = false;

    renderHome();

    expect(screen.getByText("landing")).toBeInTheDocument();
    expect(mockDispatch).not.toHaveBeenCalled();
  });
});
