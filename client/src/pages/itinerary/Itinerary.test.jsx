import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

jest.mock("react-redux", () => ({ useDispatch: () => jest.fn(), useSelector: (selector) => selector() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
let mockAuthenticated = false;
let mockAuthUser = null;
jest.mock("../../store/auth/authSelectors", () => ({ selectIsAuthenticated: () => mockAuthenticated, selectAuthUser: () => mockAuthUser }));
jest.mock("../../hooks/usePackingListProgress", () => ({ usePackingListProgress: () => (list) => list }));
jest.mock("../../store/user/userInfoSelectors.js", () => ({ selectMe: () => null }));
jest.mock("../../store/user/userInfoActions.js", () => ({ setUserInfo: jest.fn(), setUserInfoItineraries: jest.fn() }));
jest.mock("../../services/itinerary.js", () => ({ getItineraryRoads: jest.fn(() => Promise.resolve([])), getItineraryById: jest.fn(), cloneItinerary: jest.fn(), deleteItinerary: jest.fn(), setItineraryVisibility: jest.fn() }));
jest.mock("../../services/users.js", () => ({ getUserById: jest.fn(() => Promise.resolve({ id: "u2", username: "ana" })) }));
jest.mock("../../hooks/useLike.js", () => ({ useLike: () => ({ isLiked: false, likesCount: 0, handleToggleLike: jest.fn() }) }));
jest.mock("../../hooks/usePageMeta.js", () => ({ usePageMeta: jest.fn() }));
jest.mock("../../utils/visitCount", () => ({ countOfficialRoute: jest.fn() }));
jest.mock("../../utils/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("../../services/vanLogs", () => ({ getVanLogStats: jest.fn(() => Promise.resolve({ byTrip: [] })) }));
jest.mock("../../components/itineraries/map/Map.jsx", () => () => null);
let mockHeroImages;
jest.mock("../../components/itineraries/HeroCarousel.jsx", () => ({ images }) => { mockHeroImages = images; return null; });
jest.mock("../../components/seo/JsonLd.jsx", () => () => null);

import { cloneItinerary, deleteItinerary, getItineraryById, setItineraryVisibility } from "../../services/itinerary.js";
import toast from "react-hot-toast";
import { getUserById } from "../../services/users.js";
import { getVanLogStats } from "../../services/vanLogs";
import { trackEvent } from "../../utils/analytics";
import { countOfficialRoute } from "../../utils/visitCount";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { draftOfTrip, readCopiedTrip, saveCopiedTrip } from "../../utils/copiedTripStorage";
import Itinerary from "./Itinerary";

const TRIP = {
  id: "t1", userId: "u2", title: "Algarve", description: "Ruta por la costa", location: { name: "Portugal" },
  places: [], images: [], startDate: "2026-10-02", endDate: "2026-10-04", tripTotalDays: 3,
  budget: 500, currency: "EUR", numberOfPeople: 2, category: "family", likesCount: 0,
};

// Regression: the header crashed ("i18n is not defined") once the dates
// were written in the viewer's language.
it("shows the trip with its dates in the app language", async () => {
  getItineraryById.mockResolvedValue(TRIP);

  render(
    <MemoryRouter initialEntries={["/itinerary/t1"]}>
      <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
    </MemoryRouter>
  );

  expect(await screen.findByRole("heading", { name: "Algarve" })).toBeInTheDocument();
  expect(screen.getByText(/2.4 oct 2026/)).toBeInTheDocument();
});

it("counts by its title the visit to an official route, and never which trip of a person is seen", async () => {
  countOfficialRoute.mockClear();
  getItineraryById.mockResolvedValue(TRIP);
  const { unmount } = renderTrip();
  await screen.findByText("@ana");
  expect(countOfficialRoute).not.toHaveBeenCalled();
  unmount();

  // Regression: by the title shown, a route was counted apart in each language.
  getItineraryById.mockResolvedValue({ ...TRIP, originalTitle: "The Algarve by Van" });
  getUserById.mockResolvedValueOnce({ id: "u2", username: "tobeatraveller_espana", role: "official" });
  renderTrip();
  await screen.findByText("@tobeatraveller_espana");
  expect(countOfficialRoute).toHaveBeenCalledWith("The Algarve by Van");
});

it("leaves out the dates of an official route, which is an idea for any year", async () => {
  getUserById.mockResolvedValueOnce({ id: "u2", username: "tobeatraveller_espana", role: "official" });
  getItineraryById.mockResolvedValue(TRIP);

  render(
    <MemoryRouter initialEntries={["/itinerary/t1"]}>
      <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
    </MemoryRouter>
  );

  expect(await screen.findByRole("heading", { name: "Algarve" })).toBeInTheDocument();
  expect(await screen.findByText("@tobeatraveller_espana")).toBeInTheDocument();
  expect(screen.queryByText(/oct 2026/)).not.toBeInTheDocument();
});

const renderTrip = () => render(
  <MemoryRouter initialEntries={["/itinerary/t1"]}>
    <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
  </MemoryRouter>
);

// The recordings of the screen show what is under [data-readable].
it.each([["a public trip", true], ["a private one", false]])("lets a recording show %s: %s", async (_, isPublic) => {
  getItineraryById.mockResolvedValue({ ...TRIP, isPublic });
  renderTrip();

  const title = await screen.findByRole("heading", { name: "Algarve" });

  expect(title.closest("[data-readable]") !== null).toBe(isPublic);
});

const notFoundError = (message) => Object.assign(new Error(message), { status: 404 });

describe("when the trip cannot be loaded", () => {
  // Regression: a dropped connection left only "back home", with no way to ask for the trip again.
  it("offers to try again, and shows the trip once it loads", async () => {
    getItineraryById.mockRejectedValueOnce(new Error("Failed to fetch")).mockResolvedValueOnce(TRIP);
    renderTrip();

    fireEvent.click(await screen.findByRole("button", { name: "common.retry" }));

    expect(await screen.findByRole("heading", { name: "Algarve" })).toBeInTheDocument();
  });

  it("does not offer to try again for a trip that does not exist or is private", async () => {
    getItineraryById.mockRejectedValueOnce(notFoundError("Itinerary not found"));
    renderTrip();

    expect(await screen.findByText("errors.itineraryNotFoundOrPrivate")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "common.retry" })).not.toBeInTheDocument();
  });

  // Regression: it was told by the English message, so the same answer translated got a generic red box.
  it("tells a missing trip by its status, whatever the language of the message", async () => {
    getItineraryById.mockRejectedValueOnce(notFoundError("Viaje no encontrado"));
    renderTrip();

    expect(await screen.findByText("errors.itineraryNotFoundOrPrivate")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "common.retry" })).not.toBeInTheDocument();
  });

  // Regression: a broken link to a trip read "something went wrong", as if the app had failed.
  it("says a trip that does not exist was not found, and offers Explore", async () => {
    getItineraryById.mockRejectedValueOnce(notFoundError("Itinerary not found"));
    renderTrip();

    expect(await screen.findByRole("heading", { name: "errors.wrongWayTitle" })).toBeInTheDocument();
    expect(screen.queryByText("errors.title")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "errors.seeRoutes" })).toHaveAttribute("href", "/explore");
  });
});

// Regression-in-waiting: if the author could not be loaded the whole trip was replaced by an error.
it("still shows the trip, without an author, when the author cannot be loaded", async () => {
  getItineraryById.mockResolvedValue(TRIP);
  getUserById.mockRejectedValueOnce(new Error("offline"));

  render(
    <MemoryRouter initialEntries={["/itinerary/t1"]}>
      <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
    </MemoryRouter>
  );

  expect(await screen.findByRole("heading", { name: "Algarve" })).toBeInTheDocument();
  expect(screen.queryByText(/@/)).not.toBeInTheDocument();
});

// Regression: the trip waited for its author's profile, a second trip to the API, before showing anything.
it("shows the trip while its author is still loading, and the author once they arrive", async () => {
  getItineraryById.mockResolvedValue(TRIP);
  let arriveAuthor;
  getUserById.mockReturnValueOnce(new Promise((resolve) => { arriveAuthor = resolve; }));

  renderTrip();

  expect(await screen.findByRole("heading", { name: "Algarve" })).toBeInTheDocument();
  expect(screen.queryByText("@ana")).not.toBeInTheDocument();

  await act(async () => arriveAuthor({ id: "u2", username: "ana" }));

  expect(screen.getByText("@ana")).toBeInTheDocument();
});

it("shows the shape of the trip while it loads, instead of a spinner", () => {
  getItineraryById.mockReturnValue(new Promise(() => {}));

  render(
    <MemoryRouter initialEntries={["/itinerary/t1"]}>
      <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
    </MemoryRouter>
  );

  expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
});

// Two cities can share a name (Porto, Porto Alegre), so the destination says which country it is in.
it("shows the destination with its country when it has one", async () => {
  getItineraryById.mockResolvedValue({ ...TRIP, location: { name: "Porto", label: "Porto, Portugal" } });

  render(
    <MemoryRouter initialEntries={["/itinerary/t1"]}>
      <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
    </MemoryRouter>
  );

  expect(await screen.findByText("Porto, Portugal")).toBeInTheDocument();
});

// Regression: the placeholder's logo, made for the cards, showed behind the trip's title.
it("shows a trip without a photo of its own with the van photo, not the placeholder's logo", async () => {
  getItineraryById.mockResolvedValue({ ...TRIP, photoUrl: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=", hasPhoto: false });

  render(
    <MemoryRouter initialEntries={["/itinerary/t1"]}>
      <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
    </MemoryRouter>
  );

  await screen.findByRole("heading", { name: "Algarve" });
  expect(mockHeroImages[0]).toBe("/images/hero.webp");
  expect(usePageMeta).toHaveBeenLastCalledWith(expect.objectContaining({ image: null }));
});

it("says on the trip the vehicle it was slept in", async () => {
  getItineraryById.mockResolvedValue({ ...TRIP, vehicleType: "car" });

  render(
    <MemoryRouter initialEntries={["/itinerary/t1"]}>
      <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
    </MemoryRouter>
  );

  expect(await screen.findByText(/vehicle.types.car/)).toBeInTheDocument();
});

const PRIVATE_TRIP_WITH_A_PLACE = { ...TRIP, isPublic: false, places: [{ name: "Sagres", dayNumber: 1 }] };

describe("right after publishing a trip", () => {
  const renderJustPublished = (trip = TRIP) => {
    getItineraryById.mockResolvedValue(trip);
    render(
      <MemoryRouter initialEntries={[{ pathname: "/itinerary/t1", state: { justPublished: true } }]}>
        <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
      </MemoryRouter>
    );
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthUser = { id: "u2" };
  });
  afterAll(() => { mockAuthUser = null; });

  // Regression-in-waiting: after creating a trip they ended on their profile, with nothing that invited them to send it to anyone.
  it("offers to share the trip, saying it came from that prompt", async () => {
    Object.assign(navigator, { clipboard: { writeText: jest.fn(() => Promise.resolve()) } });
    renderJustPublished();

    fireEvent.click(await screen.findByRole("button", { name: "itinerary.publishedShare" }));
    fireEvent.click(screen.getByRole("button", { name: "itinerary.copyLink" }));

    await waitFor(() => expect(trackEvent).toHaveBeenCalledWith("trip_shared", { source: "published_prompt", method: "copy" }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringMatching(/\/itinerary\/t1$/));
  });

  it("says a private trip is only theirs, and offers to publish it instead of sharing it", async () => {
    renderJustPublished(PRIVATE_TRIP_WITH_A_PLACE);

    expect(await screen.findByText("itinerary.createdPrivateTitle")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "itinerary.publishedShare" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "itinerary.createdPrivatePublish" })).toBeInTheDocument();
  });

  // Regression: making it public sent them to the whole form of the trip again.
  it("publishes a private trip in one tap, and then offers to share it", async () => {
    setItineraryVisibility.mockResolvedValue({ isPublic: true });
    renderJustPublished(PRIVATE_TRIP_WITH_A_PLACE);

    fireEvent.click(await screen.findByRole("button", { name: "itinerary.createdPrivatePublish" }));

    expect(await screen.findByText("itinerary.publishedTitle")).toBeInTheDocument();
    expect(setItineraryVisibility).toHaveBeenCalledWith("t1", true);
    expect(screen.getByRole("button", { name: "itinerary.publishedShare" })).toBeInTheDocument();
  });

  // Regression: a private trip without places was offered "Publish", which the API turns down.
  it("asks for the places of a private trip without any, instead of offering to publish it", async () => {
    renderJustPublished({ ...TRIP, isPublic: false, places: [] });

    expect(await screen.findByText("itinerary.createdEmptyText")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "itinerary.createdPrivatePublish" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "itinerary.addPlaces" })).toHaveAttribute("href", "/itinerary/edit/t1#edit-places");
  });

  it("asks only once for the places, in the notice, not again further down the trip", async () => {
    renderJustPublished({ ...TRIP, isPublic: false, places: [] });

    await screen.findByText("itinerary.createdEmptyText");

    expect(screen.getAllByRole("link", { name: "itinerary.addPlaces" })).toHaveLength(1);
    expect(screen.queryByText("itinerary.noPlacesYet")).not.toBeInTheDocument();
  });

  it("goes away when dismissed", async () => {
    renderJustPublished();

    fireEvent.click(await screen.findByRole("button", { name: "itinerary.publishedDismiss" }));

    expect(screen.queryByText("itinerary.publishedTitle")).not.toBeInTheDocument();
  });

  it("is not shown to someone who opens the trip normally", async () => {
    getItineraryById.mockResolvedValue(TRIP);
    render(
      <MemoryRouter initialEntries={["/itinerary/t1"]}>
        <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
      </MemoryRouter>
    );

    await screen.findByText("Algarve");
    expect(screen.queryByText("itinerary.publishedTitle")).not.toBeInTheDocument();
  });
});

describe("the places of a trip", () => {
  const renderTrip = (places) => {
    getItineraryById.mockResolvedValue({ ...TRIP, places });
    return render(
      <MemoryRouter initialEntries={["/itinerary/t1"]}>
        <Routes>
          <Route path="/itinerary/:id" element={<Itinerary />} />
          <Route path="/explore" element={<p>explore page</p>} />
        </Routes>
      </MemoryRouter>
    );
  };

  it("links a place with coordinates to the directions", async () => {
    renderTrip([{ name: "Faro", latitude: "37.0194", longitude: "-7.9322", dayNumber: 1 }]);

    const link = await screen.findByRole("link", { name: /itinerary.directions/ });

    expect(link).toHaveAttribute("href", "https://www.google.com/maps/dir/?api=1&destination=37.0194,-7.9322");
  });

  it("invites its owner to add the places of a trip without any", async () => {
    mockAuthUser = { id: "u2" };
    renderTrip([]);

    expect(await screen.findByText("itinerary.noPlacesYet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "itinerary.addPlaces" })).toHaveAttribute("href", "/itinerary/edit/t1#edit-places");
    mockAuthUser = null;
  });

  // Regression: it opened the editor of route trips for an experience, which has its own.
  it("takes the owner of an experience without places to the editor of experiences", async () => {
    mockAuthUser = { id: "u2" };
    getItineraryById.mockResolvedValue({ ...TRIP, source: "experience", places: [] });
    render(
      <MemoryRouter initialEntries={["/itinerary/t1"]}>
        <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole("link", { name: "itinerary.addPlaces" })).toHaveAttribute("href", "/experience/edit/t1");
    mockAuthUser = null;
  });

  it("shows nothing about missing places to someone else", async () => {
    renderTrip([]);

    await screen.findByText("Algarve");

    expect(screen.queryByText("itinerary.noPlacesYet")).not.toBeInTheDocument();
  });

  it("offers no directions for a place without coordinates", async () => {
    renderTrip([{ name: "Somewhere", dayNumber: 1 }]);

    await screen.findByText("Somewhere");

    expect(screen.queryByRole("link", { name: /itinerary.directions/ })).not.toBeInTheDocument();
  });

  it("takes whoever arrived on the trip from a shared link to Explore, instead of out of the site", async () => {
    renderTrip([]);

    fireEvent.click(await screen.findByRole("button", { name: "common.back" }));

    expect(await screen.findByText("explore page")).toBeInTheDocument();
  });
});

describe("saving someone else's trip", () => {
  beforeEach(() => {
    mockAuthenticated = true;
    mockAuthUser = { id: "u1" };
    getItineraryById.mockImplementation((id) => Promise.resolve(id === "copy-1" ? { ...TRIP, id, userId: "u1", title: "My copy" } : TRIP));
    cloneItinerary.mockReset().mockResolvedValue({ id: "copy-1", source: "itinerary" });
  });
  afterEach(() => {
    mockAuthenticated = false;
    mockAuthUser = null;
    getItineraryById.mockReset();
  });

  it("makes it one of their own and opens it", async () => {
    renderTrip();

    fireEvent.click(await screen.findByRole("button", { name: "itinerary.saveToMyTrips" }));

    expect(await screen.findByRole("heading", { name: "My copy" })).toBeInTheDocument();
    expect(cloneItinerary).toHaveBeenCalledWith("t1");
    expect(screen.getByRole("link", { name: "itinerary.editItinerary" })).toHaveAttribute("href", "/itinerary/edit/copy-1");
  });

  it("can be tried again when it fails", async () => {
    cloneItinerary.mockRejectedValueOnce(new Error("offline"));
    renderTrip();

    fireEvent.click(await screen.findByRole("button", { name: "itinerary.saveToMyTrips" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("itinerary.saveToMyTripsFailed"));
    expect(screen.getByRole("button", { name: "itinerary.saveToMyTrips" })).toBeEnabled();
  });
});

describe("one's own trip", () => {
  beforeEach(() => {
    mockAuthenticated = true;
    mockAuthUser = { id: "u2" };
  });
  afterEach(() => {
    mockAuthenticated = false;
    mockAuthUser = null;
  });

  // Regression: until their profile arrived it looked like someone else's, with a button to save it that made a copy.
  it("is theirs before their profile has loaded", async () => {
    getItineraryById.mockResolvedValue(TRIP);
    renderTrip();

    expect(await screen.findByRole("link", { name: "itinerary.editItinerary" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "itinerary.saveToMyTrips" })).not.toBeInTheDocument();
  });

  it("is made private in one tap, from the trip", async () => {
    getItineraryById.mockResolvedValue({ ...TRIP, isPublic: true, places: [{ name: "Sagres", dayNumber: 1 }] });
    setItineraryVisibility.mockResolvedValue({ isPublic: false });
    renderTrip();

    fireEvent.click(await screen.findByRole("button", { name: "itinerary.makePrivate" }));

    expect(await screen.findByText("itinerary.privateNotice")).toBeInTheDocument();
    expect(setItineraryVisibility).toHaveBeenCalledWith("t1", false);
  });

  it("says what was spent on this trip, and not on the others", async () => {
    getItineraryById.mockResolvedValue(TRIP);
    getVanLogStats.mockResolvedValueOnce({ byTrip: [{ tripId: "t1", currency: "EUR", total: 23 }, { tripId: "t9", currency: "EUR", total: 999 }] });
    renderTrip();

    expect(await screen.findByText(/^23/)).toBeInTheDocument();
    expect(screen.queryByText(/999/)).not.toBeInTheDocument();
  });

  it("is not offered to be saved", async () => {
    getItineraryById.mockResolvedValue(TRIP);
    renderTrip();

    await screen.findByRole("heading", { name: "Algarve" });

    expect(screen.queryByRole("button", { name: "itinerary.saveToMyTrips" })).not.toBeInTheDocument();
  });
});

// Regression: deleting a trip was announced with the same rocket as a celebration.
it("announces a deleted trip without the success icon", async () => {
  mockAuthenticated = true;
  mockAuthUser = { id: "u2" };
  getItineraryById.mockResolvedValue(TRIP);
  deleteItinerary.mockResolvedValue({});
  render(
    <MemoryRouter initialEntries={["/itinerary/t1"]}>
      <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
    </MemoryRouter>
  );
  fireEvent.click(await screen.findByRole("button", { name: "common.moreOptions" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "itinerary.deleteItinerary" }));

  fireEvent.click(document.querySelector(".modal__btn-confirm"));

  await waitFor(() => expect(toast.success).toHaveBeenCalledWith("itinerary.deletedSuccess", { icon: null }));
  mockAuthenticated = false;
  mockAuthUser = null;
});

describe("the button to copy a route, once scrolled past", () => {
  const originalObserver = window.IntersectionObserver;
  const originalMatchMedia = window.matchMedia;
  let observed;
  beforeEach(() => {
    mockAuthenticated = false;
    localStorage.clear();
    getItineraryById.mockResolvedValue(TRIP);
    observed = [];
    window.IntersectionObserver = class {
      constructor(callback) { this.callback = callback; }
      observe(element) { observed.push({ element, callback: this.callback }); }
      disconnect() {}
    };
  });
  afterEach(() => {
    window.IntersectionObserver = originalObserver;
    window.matchMedia = originalMatchMedia;
    mockAuthenticated = false;
  });

  const scrollButtonTo = (top, isIntersecting) => act(() => observed
    .filter(({ element }) => element.classList.contains("itinerary__main-action"))
    .forEach(({ callback }) => callback([{ isIntersecting, boundingClientRect: { top } }])));
  const bar = () => screen.queryByRole("region", { name: "Algarve" });

  it("stays at the top, and goes when the first one is in sight again", async () => {
    renderTrip();
    await screen.findByRole("heading", { name: "Algarve" });
    expect(bar()).not.toBeInTheDocument();

    scrollButtonTo(-200, false);
    expect(within(bar()).getByRole("button", { name: "tripDraft.copy" })).toBeInTheDocument();

    scrollButtonTo(200, true);
    expect(bar()).not.toBeInTheDocument();
  });

  it("does not show while the first one is still further down", async () => {
    renderTrip();
    await screen.findByRole("heading", { name: "Algarve" });

    scrollButtonTo(window.innerHeight + 50, false);

    expect(bar()).not.toBeInTheDocument();
  });

  it("is not repeated on a phone, where it is always at the bottom", async () => {
    window.matchMedia = (query) => ({ matches: query.includes("max-width: 767px"), addEventListener() {}, removeEventListener() {} });
    renderTrip();
    await screen.findByRole("heading", { name: "Algarve" });

    scrollButtonTo(-200, false);

    expect(bar()).not.toBeInTheDocument();
  });

  it("is only for whoever has no account", async () => {
    mockAuthenticated = true;
    renderTrip();
    await screen.findByRole("heading", { name: "Algarve" });

    scrollButtonTo(-200, false);

    expect(bar()).not.toBeInTheDocument();
  });
});

describe("saving without an account", () => {
  beforeEach(() => {
    mockAuthenticated = false;
    localStorage.clear();
    cloneItinerary.mockReset().mockResolvedValue({ id: "copy-1", source: "itinerary" });
    getItineraryById.mockResolvedValue(TRIP);
  });
  afterEach(() => { mockAuthenticated = false; });

  it("copies the route to this browser to change it there, before asking for an account", async () => {
    render(
      <MemoryRouter initialEntries={["/itinerary/t1"]}>
        <Routes>
          <Route path="/itinerary/:id" element={<Itinerary />} />
          <Route path="/itinerary/:id/draft" element={<p>the draft</p>} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole("button", { name: "tripDraft.copy" }));

    expect(screen.getByText("the draft")).toBeInTheDocument();
    expect(readCopiedTrip("t1").values.title).toBe("Algarve");
    expect(cloneItinerary).not.toHaveBeenCalled();
  });

  it("offers to go on with the copy they already have here", async () => {
    saveCopiedTrip("t1", draftOfTrip(TRIP));
    renderTrip();

    expect(await screen.findByRole("link", { name: "tripDraft.continue" })).toHaveAttribute("href", "/itinerary/t1/draft");
    expect(screen.queryByRole("button", { name: "tripDraft.copy" })).not.toBeInTheDocument();
  });

  it("tells what the app is to whoever has no account, and only to them", async () => {
    const { unmount } = renderTrip();
    expect(await screen.findByRole("heading", { name: "guest.title" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "guest.create" })).toHaveAttribute("href", "/register");
    expect(screen.getByText("guest.saveNote")).toBeInTheDocument();
    unmount();

    mockAuthenticated = true;
    renderTrip();
    expect(await screen.findByRole("heading", { name: "Algarve" })).toBeInTheDocument();
    expect(screen.queryByText("guest.title")).not.toBeInTheDocument();
    expect(screen.queryByText("guest.saveNote")).not.toBeInTheDocument();
  });
});

it("opens a trip of several days on the first, the others by their header", async () => {
  getItineraryById.mockResolvedValue({ ...TRIP, places: [{ id: "a", name: "Sagres", dayNumber: 1 }, { id: "b", name: "Lagos", dayNumber: 2 }] });
  renderTrip();

  const [firstDay, secondDay] = await screen.findAllByRole("button", { expanded: false }).then(() => ["Sagres", "Lagos"].map((name) => screen.getByRole("button", { name: new RegExp(`itinerary.dayHeader.*${name}`) })));
  expect(firstDay).toHaveAttribute("aria-expanded", "true");
  expect(secondDay).toHaveAttribute("aria-expanded", "false");

  fireEvent.click(secondDay);

  expect(secondDay).toHaveAttribute("aria-expanded", "true");
});
