import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { within } from "@testing-library/react";

jest.mock("react-redux", () => ({ useDispatch: () => jest.fn(), useSelector: (selector) => selector() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
let mockAuthenticated = false;
jest.mock("../../store/auth/authSelectors", () => ({ selectIsAuthenticated: () => mockAuthenticated, selectAuthUser: () => null }));
jest.mock("../../hooks/usePackingListProgress", () => ({ usePackingListProgress: () => (list) => list }));
let mockMe = null;
jest.mock("../../store/user/userInfoSelectors.js", () => ({ selectMe: () => mockMe }));
jest.mock("../../store/user/userInfoActions.js", () => ({ setUserInfo: jest.fn(), setUserInfoItineraries: jest.fn() }));
jest.mock("../../services/itinerary.js", () => ({ getItineraryById: jest.fn(), cloneItinerary: jest.fn(), deleteItinerary: jest.fn(), setItineraryVisibility: jest.fn() }));
jest.mock("../../services/users.js", () => ({ getUserById: jest.fn(() => Promise.resolve({ id: "u2", username: "ana" })) }));
jest.mock("../../services/favorites.js", () => ({ addFavorite: jest.fn(), removeFavorite: jest.fn(), checkIsFavorite: jest.fn() }));
jest.mock("../../hooks/useLike.js", () => ({ useLike: () => ({ isLiked: false, likesCount: 0, handleToggleLike: jest.fn() }) }));
jest.mock("../../hooks/usePageMeta.js", () => ({ usePageMeta: jest.fn() }));
jest.mock("../../utils/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("../../utils/shareTrip", () => ({ shareTrip: jest.fn() }));
jest.mock("../../components/itineraries/comments/Comments.jsx", () => () => null);
jest.mock("../../components/itineraries/map/Map.jsx", () => () => null);
let mockHeroImages;
jest.mock("../../components/itineraries/HeroCarousel.jsx", () => ({ images }) => { mockHeroImages = images; return null; });
jest.mock("../../components/seo/JsonLd.jsx", () => () => null);

import { cloneItinerary, deleteItinerary, getItineraryById, setItineraryVisibility } from "../../services/itinerary.js";
import toast from "react-hot-toast";
import { getUserById } from "../../services/users.js";
import { shareTrip } from "../../utils/shareTrip";
import { trackEvent } from "../../utils/analytics";
import { usePageMeta } from "../../hooks/usePageMeta.js";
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

const renderTrip = () => render(
  <MemoryRouter initialEntries={["/itinerary/t1"]}>
    <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
  </MemoryRouter>
);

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

    expect(await screen.findByRole("heading", { name: "errors.pageNotFoundTitle" })).toBeInTheDocument();
    expect(screen.queryByText("errors.title")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "nav.explore" })).toHaveAttribute("href", "/explore");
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

// Regression: an icon with its name only in a tooltip, which a phone never shows.
it("shows the name of copying someone else's trip, not only an icon", async () => {
  getItineraryById.mockResolvedValue(TRIP);

  render(
    <MemoryRouter initialEntries={["/itinerary/t1"]}>
      <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
    </MemoryRouter>
  );

  expect(await screen.findByRole("button", { name: "itinerary.cloneToMyTrips" })).toHaveTextContent("itinerary.cloneToMyTrips");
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
    mockMe = { id: "u2" };
  });
  afterAll(() => { mockMe = null; });

  // Regression-in-waiting: after creating a trip they ended on their profile, with nothing that invited them to send it to anyone.
  it("offers to share the trip, and shares it, saying it came from that prompt", async () => {
    shareTrip.mockResolvedValue("native");
    renderJustPublished();

    fireEvent.click(await screen.findByRole("button", { name: "itinerary.publishedShare" }));

    await screen.findByText("itinerary.publishedTitle");
    expect(shareTrip).toHaveBeenCalledWith(expect.objectContaining({ title: "Algarve" }));
    expect(trackEvent).toHaveBeenCalledWith("trip_shared", { source: "published_prompt", method: "native" });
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

  it("links a place with coordinates to the directions, outside the button that selects it", async () => {
    renderTrip([{ name: "Faro", latitude: "37.0194", longitude: "-7.9322", dayNumber: 1 }]);

    const link = await screen.findByRole("link", { name: /itinerary.directions/ });

    expect(link).toHaveAttribute("href", "https://www.google.com/maps/dir/?api=1&destination=37.0194,-7.9322");
    expect(link.closest('[role="button"]')).toBeNull();
    expect(within(screen.getByRole("button", { name: /Faro/ })).queryByRole("link")).toBeNull();
  });

  it("invites its owner to add the places of a trip without any", async () => {
    mockMe = { id: "u2" };
    renderTrip([]);

    expect(await screen.findByText("itinerary.noPlacesYet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "itinerary.addPlaces" })).toHaveAttribute("href", "/itinerary/edit/t1#edit-places");
    mockMe = null;
  });

  // Regression: it opened the editor of route trips for an experience, which has its own.
  it("takes the owner of an experience without places to the editor of experiences", async () => {
    mockMe = { id: "u2" };
    getItineraryById.mockResolvedValue({ ...TRIP, source: "experience", places: [] });
    render(
      <MemoryRouter initialEntries={["/itinerary/t1"]}>
        <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole("link", { name: "itinerary.addPlaces" })).toHaveAttribute("href", "/experience/edit/t1");
    mockMe = null;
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

describe("copying someone else's trip", () => {
  beforeEach(() => {
    mockAuthenticated = true;
    getItineraryById.mockResolvedValue(TRIP);
    cloneItinerary.mockReset().mockResolvedValue({ id: "copy-1", source: "itinerary" });
  });
  afterEach(() => { mockAuthenticated = false; });

  // Regression: one tap on an unlabelled icon made a copy and opened it, without saying what was happening.
  it("says what copying does before making the copy", async () => {
    renderTrip();

    fireEvent.click(await screen.findByRole("button", { name: "itinerary.cloneToMyTrips" }));

    expect(screen.getByText("itinerary.cloneConfirmDesc")).toBeInTheDocument();
    expect(cloneItinerary).not.toHaveBeenCalled();
  });

  it("makes the copy once they confirm", async () => {
    renderTrip();
    fireEvent.click(await screen.findByRole("button", { name: "itinerary.cloneToMyTrips" }));

    fireEvent.click(document.querySelector(".modal__btn-confirm"));

    await waitFor(() => expect(cloneItinerary).toHaveBeenCalledWith("t1"));
  });
});

// Regression: deleting a trip was announced with the same rocket as a celebration.
it("announces a deleted trip without the success icon", async () => {
  mockAuthenticated = true;
  mockMe = { id: "u2" };
  getItineraryById.mockResolvedValue(TRIP);
  deleteItinerary.mockResolvedValue({});
  render(
    <MemoryRouter initialEntries={["/itinerary/t1"]}>
      <Routes><Route path="/itinerary/:id" element={<Itinerary />} /></Routes>
    </MemoryRouter>
  );
  fireEvent.click(await screen.findByRole("button", { name: "common.moreOptions" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "common.delete" }));

  fireEvent.click(document.querySelector(".modal__btn-confirm"));

  await waitFor(() => expect(toast.success).toHaveBeenCalledWith("itinerary.deletedSuccess", { icon: null }));
  mockAuthenticated = false;
  mockMe = null;
});
