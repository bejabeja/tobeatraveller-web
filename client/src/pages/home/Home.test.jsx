import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let mockAuthenticated = true;
let mockMe = null;
let mockFeed = [];
const mockDispatch = jest.fn(() => Promise.resolve());

jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch, useSelector: (selector) => selector() }));
let mockFeaturedLanguage = "en";
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "en" } }) }));
jest.mock("../../store/auth/authSelectors.js", () => ({ selectIsAuthenticated: () => mockAuthenticated }));
let mockMeError = null;
let mockVanTrips = [];
let mockFeatured = [{ id: "f1", title: "Destacado" }];
let mockFeaturedError = null;
jest.mock("../../hooks/useVanTrips.js", () => ({ useVanTrips: () => mockVanTrips }));
jest.mock("../../store/user/userInfoSelectors.js", () => ({ selectMe: () => mockMe, selectMeError: () => mockMeError }));
jest.mock("../../components/featureShowcase/FeatureShowcase.jsx", () => () => null);
jest.mock("../../components/hero/Hero.jsx", () => () => null);
jest.mock("../../components/home/WorldMap.jsx", () => () => <div data-testid="world-map" />);
jest.mock("../../components/home/VanToday.jsx", () => () => <div>van-today</div>);
jest.mock("../../components/home/HomeNews.jsx", () => () => <div>home-news</div>);
jest.mock("../../components/users/UsersSection.jsx", () => () => null);
jest.mock("../../components/LoadingButton.jsx", () => () => null);
jest.mock("../../components/itineraries/ItinerariesSection.jsx", () => ({ itineraries, isLoading }) => (
  <div>{isLoading ? "skeleton" : `trips:${itineraries.map((trip) => trip.title).join(",")}`}</div>
));
jest.mock("../../utils/constants/constants.js", () => ({ FEATURES: { SHOW_HOME_STATS: false } }));
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("@tobeatraveller/shared/src/utils/homeTab.js"),
  initFeaturedItineraries: () => "init-featured",
  initFeaturedUsers: () => "init-users",
  initFeed: () => "init-feed",
  initStats: () => "init-stats",
  selectFeaturedItineraries: () => mockFeatured,
  selectFeaturedItinerariesError: () => mockFeaturedError,
  selectFeaturedItinerariesLanguage: () => mockFeaturedLanguage,
  selectFeaturedItinerariesLoading: () => false,
  selectFeaturedUsers: () => [],
  selectFeaturedUsersLoading: () => false,
  selectFeed: () => mockFeed,
  selectFeedLoading: () => false,
  selectFeedPage: () => 1,
  selectFeedTotalPages: () => 1,
  selectStats: () => ({}),
}));

import Home from "./Home";

const renderHome = () => render(<MemoryRouter><Home /></MemoryRouter>);
const FEED_TRIP = { id: "s1", title: "De alguien que sigo" };

beforeEach(() => {
  jest.clearAllMocks();
  mockAuthenticated = true;
  mockMe = { id: "u1", followingListIds: [] };
  mockFeed = [];
  mockMeError = null;
  mockVanTrips = [];
  mockFeaturedLanguage = "en";
  mockFeatured = [{ id: "f1", title: "Destacado" }];
  mockFeaturedError = null;
});

describe("featured trips that could not be loaded", () => {
  // Regression: a failed request looked like a site with no trips at all, and could not be asked again.
  it("says they could not be loaded and asks again, instead of showing no trips", () => {
    mockAuthenticated = false;
    mockFeatured = [];
    mockFeaturedError = "Error fetching featured itineraries";
    renderHome();
    mockDispatch.mockClear();

    fireEvent.click(screen.getByRole("button", { name: "explore.tryAgain" }));

    expect(screen.getByRole("alert")).toHaveTextContent("explore.errorMsg");
    expect(screen.queryByText("trips:")).not.toBeInTheDocument();
    expect(mockDispatch).toHaveBeenCalledWith("init-featured");
  });
});

describe("Home for someone signed in", () => {
  // Regression-in-waiting: it was the visitor's Home with a greeting on top, pitch and all.
  it("leaves out the world map and the pitch lines written for visitors", async () => {
    renderHome();

    await screen.findByText("trips:Destacado");
    expect(screen.queryByTestId("world-map")).not.toBeInTheDocument();
    expect(screen.queryByText("home.featuredSubtitle")).not.toBeInTheDocument();
    expect(screen.queryByText("home.exploreSubtitle")).not.toBeInTheDocument();
  });

  // The app is for van life: nobody has to say they live in a van to get its panel.
  it("starts with what is theirs: their day in the van and what is new", async () => {
    renderHome();

    expect(await screen.findByText("home-news")).toBeInTheDocument();
    expect(screen.getByText("van-today")).toBeInTheDocument();
  });

  it("opens on the people they follow when they have something new", async () => {
    mockMe = { id: "u1", followingListIds: [{ id: "u2" }] };
    mockFeed = [FEED_TRIP];

    renderHome();

    expect(await screen.findByText("trips:De alguien que sigo")).toBeInTheDocument();
    expect(screen.queryByText("trips:Destacado")).not.toBeInTheDocument();
  });

  it("opens on discovering when they follow nobody", async () => {
    renderHome();

    expect(await screen.findByText("trips:Destacado")).toBeInTheDocument();
  });

  // Regression-in-waiting: someone following people whose feed is empty landed on "nothing here yet".
  it("opens on discovering when the people they follow have shared nothing yet", async () => {
    mockMe = { id: "u1", followingListIds: [{ id: "u2" }] };
    mockFeed = [];

    renderHome();

    expect(await screen.findByText("trips:Destacado")).toBeInTheDocument();
  });

  it("does not choose a tab before the profile is known, so it does not open one and swap it", () => {
    mockMe = null;

    renderHome();

    expect(screen.getByText("skeleton")).toBeInTheDocument();
    expect(screen.queryByText("trips:Destacado")).not.toBeInTheDocument();
  });

  // Regression-in-waiting: a profile that failed to load left the whole Home on its skeleton for good.
  it("does not wait for a profile that failed to load: it shows what there is to discover", async () => {
    mockMe = null;
    mockMeError = "Network request failed";

    renderHome();

    expect(await screen.findByText("trips:Destacado")).toBeInTheDocument();
  });

  it("goes where they choose, whatever opened first", async () => {
    mockMe = { id: "u1", followingListIds: [{ id: "u2" }] };
    mockFeed = [FEED_TRIP];
    renderHome();
    await screen.findByText("trips:De alguien que sigo");

    fireEvent.click(screen.getByRole("button", { name: /home.tabDiscover/ }));

    await waitFor(() => expect(screen.getByText("trips:Destacado")).toBeInTheDocument());
  });

});

describe("Home for a visitor", () => {
  it("keeps the map and the pitch, which is what it is for", async () => {
    mockAuthenticated = false;
    mockMe = null;

    renderHome();

    expect(await screen.findByTestId("world-map")).toBeInTheDocument();
    expect(screen.getByText("home.featuredSubtitle")).toBeInTheDocument();
    expect(screen.queryByText("home-news")).not.toBeInTheDocument();
    expect(screen.queryByText("van-today")).not.toBeInTheDocument();
  });

  it("puts the trips made by van first, with a way to see all of them", async () => {
    mockAuthenticated = false;
    mockMe = null;
    mockVanTrips = [{ id: "v1", title: "Costa portuguesa en furgo" }];

    renderHome();

    expect(await screen.findByText("trips:Costa portuguesa en furgo")).toBeInTheDocument();
    expect(screen.getByText("home.vanTrips")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "home.seeAllRoutes" })).toHaveAttribute("href", "/explore");
    const shelves = screen.getAllByText(/^trips:/).map((shelf) => shelf.textContent);
    expect(shelves[0]).toBe("trips:Costa portuguesa en furgo");
  });

  // Regression: "Van routes" and "Featured trips" showed the same three trips one above the other.
  it("leaves out of the featured trips the ones already on the van shelf", async () => {
    mockAuthenticated = false;
    mockMe = null;
    mockVanTrips = [{ id: "v1", title: "Asturias" }];
    mockFeatured = [{ id: "v1", title: "Asturias" }, { id: "f2", title: "Picos" }];

    renderHome();

    expect(await screen.findByText("trips:Picos")).toBeInTheDocument();
    expect(screen.getAllByText(/^trips:/).map((shelf) => shelf.textContent)).toEqual(["trips:Asturias", "trips:Picos"]);
  });

  it("shows no featured shelf when all of its trips are already on the van shelf", async () => {
    mockAuthenticated = false;
    mockMe = null;
    mockVanTrips = [{ id: "v1", title: "Asturias" }];
    mockFeatured = [{ id: "v1", title: "Asturias" }];

    renderHome();

    expect(await screen.findByText("trips:Asturias")).toBeInTheDocument();
    expect(screen.queryByText("home.featuredTrips")).not.toBeInTheDocument();
  });

  it("shows no van shelf when there are no trips by van yet", async () => {
    mockAuthenticated = false;
    mockMe = null;

    renderHome();

    expect(await screen.findByTestId("world-map")).toBeInTheDocument();
    expect(screen.queryByText("home.vanTrips")).not.toBeInTheDocument();
  });
});

describe("Home featured routes", () => {
  // Regression: after switching language the home page kept the official routes in the old one.
  it("asks again for the featured routes it has in another language", () => {
    mockFeaturedLanguage = "es";

    renderHome();

    expect(mockDispatch).toHaveBeenCalledWith("init-featured");
  });

  it("does not ask again for the featured routes it already has in this language", () => {
    renderHome();

    expect(mockDispatch).not.toHaveBeenCalledWith("init-featured");
  });
});
