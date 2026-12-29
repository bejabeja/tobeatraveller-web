import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { getDestinations, getFeaturedItineraries, getItinerariesByFilters } from "../../services/itineraries";
import { getAllUsers, getFeaturedUsers } from "../../services/users";
import { getRecentSearches, rememberSearch } from "../../utils/recentSearches";
import Search from "./Search";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
jest.mock("../../services/itineraries", () => ({ getItinerariesByFilters: jest.fn(), getFeaturedItineraries: jest.fn(), getDestinations: jest.fn() }));
jest.mock("../../services/users", () => ({ getAllUsers: jest.fn(), getFeaturedUsers: jest.fn() }));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: jest.fn() }));
jest.mock("../../components/itineraries/ItinerariesSection", () => ({ itineraries }) => itineraries.map(({ id, title }) => <a key={id} href={`#${id}`}>{title}</a>));
jest.mock("../../components/users/UsersSection", () => ({ users }) => users.map(({ id, username }) => <a key={id} href={`#${id}`}>@{username}</a>));

const TRIP = { id: "t1", title: "Sidra y Picos", location: { name: "Asturias" }, tripTotalDays: 7 };
const ANA = { id: "u1", username: "ana" };
const DESTINATIONS = [{ name: "Asturias", countryCode: "ES", count: 2 }, { name: "Lisboa", countryCode: "PT", count: 1 }];

// Its name is in pieces, with the part that matches in bold.
const findPlace = (name) => screen.findByText((_, element) => element.className === "place-row__name" && element.textContent === name);

const Address = () => <span data-testid="address">{useLocation().pathname + useLocation().search}</span>;
const renderSearch = (path = "/search") => render(<MemoryRouter initialEntries={[path]}><Search /><Address /></MemoryRouter>);

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  getFeaturedItineraries.mockResolvedValue([]);
  getFeaturedUsers.mockResolvedValue([]);
  getItinerariesByFilters.mockResolvedValue({ itineraries: [TRIP], totalItems: 1 });
  getAllUsers.mockResolvedValue({ users: [ANA] });
  getDestinations.mockResolvedValue(DESTINATIONS);
});

describe("Search: results", () => {
  it("shows routes, places and people at once, and keeps the search in the address", async () => {
    renderSearch();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "astur" } });

    expect(await screen.findByRole("link", { name: "Sidra y Picos" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "@ana" })).toBeInTheDocument();
    expect((await findPlace("Asturias, España")).closest("a")).toHaveAttribute("href", "/explore?location=Asturias&trips=all");
    expect(screen.queryByRole("link", { name: /Lisboa/ })).not.toBeInTheDocument();
    expect(screen.getByTestId("address")).toHaveTextContent("/search?q=astur");
  });

  it("shows one kind only when it is chosen", async () => {
    renderSearch("/search?q=astur");
    await screen.findByRole("link", { name: "@ana" });

    fireEvent.click(screen.getByRole("button", { name: "search.tab.places" }));

    expect(await findPlace("Asturias, España")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "@ana" })).not.toBeInTheDocument();
  });

  it("finds the places of a country by its name", async () => {
    renderSearch("/search?q=portugal");

    expect(await findPlace("Lisboa, Portugal")).toBeInTheDocument();
  });
});

describe("Search: nothing to show", () => {
  beforeEach(() => {
    getItinerariesByFilters.mockResolvedValue({ itineraries: [], totalItems: 0 });
    getAllUsers.mockResolvedValue({ users: [] });
  });

  it("offers to plan the route with AI or to see them all", async () => {
    renderSearch("/search?q=zzz");

    expect(await screen.findByText("search.noRoutesFor")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "search.planWithAI" })).toHaveAttribute("href", "/create-itinerary");
    expect(screen.getByRole("link", { name: "search.seeAllRoutes" })).toHaveAttribute("href", "/explore");
  });

  // Regression: a search that failed said there was nothing by that name, so they gave up looking.
  it("says the search failed, not that there are no results, and searches again on retry", async () => {
    getItinerariesByFilters.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ itineraries: [TRIP], totalItems: 1 });
    renderSearch("/search?q=astur");

    expect(await screen.findByText("globalSearch.searchFailed")).toBeInTheDocument();
    expect(screen.queryByText("search.noRoutesFor")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "common.retry" }));

    expect(await screen.findByRole("link", { name: "Sidra y Picos" })).toBeInTheDocument();
  });

  it("says the suggestions could not be loaded, not that a search failed, before anything is typed", async () => {
    getFeaturedItineraries.mockRejectedValue(new Error("offline"));
    renderSearch();

    expect(await screen.findByText("globalSearch.suggestionsFailed")).toBeInTheDocument();
  });
});

describe("Search: recent searches", () => {
  it("offers the last ones before typing, and repeats the one pressed", async () => {
    rememberSearch("Pirineo");
    renderSearch();

    fireEvent.click(screen.getByRole("button", { name: "Pirineo" }));

    expect(await screen.findByRole("link", { name: "Sidra y Picos" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveValue("Pirineo");
  });

  it("remembers a search once a result is opened, not while typing", async () => {
    renderSearch("/search?q=astur");
    const route = await screen.findByRole("link", { name: "Sidra y Picos" });
    expect(getRecentSearches()).toEqual([]);

    fireEvent.click(route);

    expect(getRecentSearches()).toEqual(["astur"]);
  });

  it("keeps the last ones at hand below the results", async () => {
    rememberSearch("Pirineo");
    renderSearch("/search?q=astur");

    expect(await screen.findByRole("button", { name: "Pirineo" })).toBeInTheDocument();
  });

  it("clears them", async () => {
    rememberSearch("Pirineo");
    renderSearch();

    fireEvent.click(within(screen.getByRole("region", { name: "search.recent" })).getByRole("button", { name: "search.clearRecent" }));

    expect(screen.queryByRole("button", { name: "Pirineo" })).not.toBeInTheDocument();
    expect(getRecentSearches()).toEqual([]);
  });
});
