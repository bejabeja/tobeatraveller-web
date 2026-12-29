import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, useLocation, useNavigate } from "react-router-dom";

const mockDispatch = jest.fn(() => Promise.resolve());
jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch, useSelector: (selector) => selector() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
jest.mock("../../store/auth/authSelectors.js", () => ({ selectIsAuthenticated: () => true }));
jest.mock("../../hooks/usePageMeta.js", () => ({ usePageMeta: jest.fn() }));
jest.mock("./ExploreMap", () => ({ __esModule: true, default: ({ filters }) => <div data-testid="map">{JSON.stringify(filters)}</div> }));
jest.mock("../../services/itineraries", () => ({ getRouteCountries: () => Promise.resolve([]) }));

jest.mock("../../components/filters/Filters.jsx", () => ({ filters, onChange }) => (
  <>
    <span data-testid="filters">{JSON.stringify(filters)}</span>
    <button type="button" onClick={() => onChange({})}>reset filters</button>
    <button type="button" onClick={() => onChange({ query: "Lisbon", idealFor: "nature" })}>search Lisbon</button>
  </>
));
jest.mock("../../components/itineraries/ItinerariesSection.jsx", () => () => null);
jest.mock("../../components/LoadingButton.jsx", () => () => null);
jest.mock("@tobeatraveller/shared", () => ({
  initExploreItineraries: jest.fn((params) => ({ type: "init-explore", params })),
  loadMoreExploreItineraries: jest.fn(),
  setExplorePagination: jest.fn(),
  selectExploreItineraries: () => [],
  selectExploreItinerariesError: () => null,
  selectExploreItinerariesLoading: () => false,
  selectExploreItinerariesLoadingMore: () => false,
  selectExplorePage: () => 1,
  selectExploreTotalItems: () => 0,
  selectExploreTotalPages: () => 1,
  formatNumber: (value) => String(value),
  countryName: (code) => code,
}));

import Explore from "./Explore";

const AddressProbe = () => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <span data-testid="address">{pathname}{search}</span>
      <button type="button" onClick={() => navigate(-1)}>back</button>
    </>
  );
};

const renderExplore = (path = "/explore") => render(
  <MemoryRouter initialEntries={[path]}>
    <Link to="/explore?location=Lisboa">pick Lisboa on the map</Link>
    <Link to="/explore?location=Porto&trips=all">pick Porto on the map</Link>
    <AddressProbe />
    <Explore />
  </MemoryRouter>,
);

beforeEach(() => jest.clearAllMocks());

describe("Explore: the map", () => {
  it("opens on the list, and changes to the map of the same search", async () => {
    renderExplore("/explore?country=PT");
    expect(screen.queryByTestId("map")).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: "explore.map" })[0]);

    expect(await screen.findByTestId("map")).toHaveTextContent('"country":"PT"');
    expect(screen.getByTestId("address")).toHaveTextContent("view=map");
  });

  it("opens on the map from an address that says so, and goes back to the list", async () => {
    renderExplore("/explore?view=map");
    expect(await screen.findByTestId("map")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "explore.list" }));

    expect(screen.queryByTestId("map")).not.toBeInTheDocument();
    expect(screen.getByTestId("address")).toHaveTextContent(/^\/explore$/);
  });

  // The pills are not on the map: a country left on would hide routes without a word.
  // Regression: the list kept the filters of the map under an address without them.
  it("goes back to the search the list had before the map", async () => {
    renderExplore("/explore?country=PT");
    fireEvent.click(screen.getAllByRole("button", { name: "explore.map" })[0]);
    expect(await screen.findByTestId("map")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "search Lisbon" }));
    expect(screen.getByTestId("address")).toHaveTextContent("Lisbon");

    fireEvent.click(screen.getByRole("button", { name: "back" }));

    expect(screen.getByTestId("address")).toHaveTextContent("/explore?country=PT");
    expect(screen.getByTestId("filters")).toHaveTextContent('"country":"PT"');
    expect(screen.getByTestId("filters")).not.toHaveTextContent("Lisbon");
  });

  it("says on the map which country is on, and takes it off from there", async () => {
    renderExplore("/explore?view=map&country=PT");

    fireEvent.click(screen.getByRole("button", { name: "explore.removeFilter: PT" }));

    expect(await screen.findByTestId("map")).not.toHaveTextContent("country");
  });
});

describe("Explore: a destination chosen on the world map", () => {
  // Regression-in-waiting: a pin on the map goes to /explore?location=..., which when already
  // on Explore is the same page: nothing happened.
  it("searches the destination chosen on the map while already on the page", () => {
    renderExplore();

    fireEvent.click(screen.getByRole("link", { name: "pick Lisboa on the map" }));

    expect(mockDispatch).toHaveBeenCalledWith({ type: "init-explore", params: expect.objectContaining({ query: "Lisboa" }) });
  });

  // Regression-in-waiting: after clearing the filters the address still said Lisboa, so the same pin was the same address.
  it("searches the same destination again when it is chosen again after clearing the filters", () => {
    renderExplore("/explore?location=Lisboa");
    fireEvent.click(screen.getByRole("button", { name: "reset filters" }));
    mockDispatch.mockClear();

    fireEvent.click(screen.getByRole("link", { name: "pick Lisboa on the map" }));

    expect(mockDispatch).toHaveBeenCalledWith({ type: "init-explore", params: expect.objectContaining({ query: "Lisboa" }) });
  });
});

describe("Explore: trips in a vehicle", () => {
  // Regression: Explore opened on "All", with trips of every kind before the routes in a vehicle.
  it("opens on them when nothing else is asked for", () => {
    renderExplore();

    expect(mockDispatch).toHaveBeenCalledWith({ type: "init-explore", params: expect.objectContaining({ withVehicle: "true" }) });
  });

  it("shows every trip from an address that asks for them all", () => {
    renderExplore("/explore?trips=all");

    expect(mockDispatch).toHaveBeenCalledWith({ type: "init-explore", params: expect.not.objectContaining({ withVehicle: "true" }) });
  });

  it("goes back to the trips in a vehicle when every filter is cleared", () => {
    renderExplore("/explore?trips=all&idealFor=nature");

    fireEvent.click(screen.getByRole("button", { name: "explore.clearAll" }));

    expect(screen.getByTestId("address")).toHaveTextContent(/^\/explore$/);
  });
});

describe("Explore: a place chosen on the map while already here", () => {
  it("shows every trip there when the map asked for them all", () => {
    renderExplore();
    mockDispatch.mockClear();

    fireEvent.click(screen.getByRole("link", { name: "pick Porto on the map" }));

    expect(mockDispatch).toHaveBeenCalledWith({
      type: "init-explore",
      params: expect.objectContaining({ query: "Porto" }),
    });
    expect(mockDispatch).not.toHaveBeenCalledWith({
      type: "init-explore",
      params: expect.objectContaining({ withVehicle: "true" }),
    });
  });
});

describe("Explore: dropping one filter", () => {
  it("drops only the chip that was pressed and keeps the rest of the search", () => {
    renderExplore();
    fireEvent.click(screen.getByRole("button", { name: "search Lisbon" }));

    fireEvent.click(screen.getByRole("button", { name: "explore.removeFilter: explore.nature" }));

    expect(screen.getByTestId("address")).toHaveTextContent("location=Lisbon");
    expect(screen.getByTestId("address")).not.toHaveTextContent("idealFor=nature");
  });
});

describe("Explore: filters and sort in the address", () => {
  it("opens as it was left: the filters and the sort come from the address", () => {
    renderExplore("/explore?season=summer&durationMax=5&sort=cheapest");

    expect(mockDispatch).toHaveBeenCalledWith({
      type: "init-explore",
      params: expect.objectContaining({ season: "summer", durationMax: "5", sortBy: "cheapest" }),
    });
  });

  it("opens with the featured order, routes in a vehicle first, and keeps it out of the address", () => {
    renderExplore();

    expect(mockDispatch).toHaveBeenCalledWith({ type: "init-explore", params: expect.objectContaining({ sortBy: "featured" }) });
    expect(screen.getByRole("combobox", { name: "explore.sortBy" })).toHaveTextContent("explore.sortFeatured");
    expect(screen.getByTestId("address")).toHaveTextContent(/^\/explore$/);
  });

  it("writes the sort to the address, so going back from a trip finds it", () => {
    renderExplore();

    fireEvent.click(screen.getByRole("combobox", { name: "explore.sortBy" }));
    fireEvent.click(screen.getByRole("option", { name: "explore.sortLiked" }));

    expect(screen.getByTestId("address")).toHaveTextContent("/explore?sort=liked");
  });

  it("writes a search to the address and keeps what else the address carried", () => {
    renderExplore("/explore?utm_source=newsletter");

    fireEvent.click(screen.getByRole("button", { name: "search Lisbon" }));

    expect(screen.getByTestId("address")).toHaveTextContent("utm_source=newsletter");
    expect(screen.getByTestId("address")).toHaveTextContent("location=Lisbon");
    expect(screen.getByTestId("address")).toHaveTextContent("idealFor=nature");
  });

  // The router can show the page's own write of the address after the filters have moved on (typing
  // fast): taking it for a destination chosen on the map would put the old search back.
  it("does not take its own late change of the address for a destination chosen on the map", () => {
    render(
      <MemoryRouter initialEntries={["/explore"]}>
        <Link to="/explore?location=Faro" state={{ exploreAddressSync: true }}>late write of the address</Link>
        <Explore />
      </MemoryRouter>,
    );
    mockDispatch.mockClear();

    fireEvent.click(screen.getByRole("link", { name: "late write of the address" }));

    expect(mockDispatch).not.toHaveBeenCalledWith({ type: "init-explore", params: expect.objectContaining({ query: "Faro" }) });
  });
});

describe("Explore: nothing found", () => {
  // Regression: it said to change the filters but gave no way to do it there.
  it("clears the filters from where it says nothing was found", () => {
    renderExplore("/explore?location=Lisboa");

    fireEvent.click(screen.getByRole("button", { name: "search.seeAllRoutes" }));

    expect(screen.getByTestId("address")).toHaveTextContent(/^\/explore$/);
  });

  it("offers to plan a route with AI when there are none yet", () => {
    renderExplore();

    expect(screen.getByRole("link", { name: "search.planWithAI" })).toHaveAttribute("href", "/create-itinerary");
  });
});
