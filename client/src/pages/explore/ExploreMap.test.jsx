import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { getItinerariesByFilters } from "../../services/itineraries";
import ExploreMap from "./ExploreMap";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
jest.mock("../../services/itineraries", () => ({ getItinerariesByFilters: jest.fn() }));
jest.mock("../../components/map/RoutesMap", () => ({ routes, selectedId, onSelect }) => (
  <div>
    <span data-testid="selected">{selectedId}</span>
    {routes.map(({ id }) => <button key={id} type="button" onClick={() => onSelect(id)}>pin {id}</button>)}
  </div>
));

const FILTERS = { country: "ES" };
const route = (id, location) => ({ id, title: `Route ${id}`, tripTotalDays: 7, location });
const ROUTES = [route("a", { name: "Asturias", lat: 43, lon: -5 }), route("b", { name: "Galicia", lat: 42, lon: -8 }), route("lost", { name: "Nowhere" })];

const renderMap = (onClearFilters = jest.fn(), hasActiveFilters = true) =>
  render(<MemoryRouter><ExploreMap filters={FILTERS} sortBy="featured" onClearFilters={onClearFilters} hasActiveFilters={hasActiveFilters} /></MemoryRouter>);

describe("ExploreMap", () => {
  it("shows the routes of the search that have a place, with the first one open", async () => {
    getItinerariesByFilters.mockResolvedValue({ itineraries: ROUTES });
    renderMap();

    expect(await screen.findByRole("button", { name: "pin a" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "pin lost" })).not.toBeInTheDocument();
    expect(screen.getByTestId("selected")).toHaveTextContent("a");
    expect(getItinerariesByFilters).toHaveBeenCalledWith(expect.objectContaining({ country: "ES" }));
  });

  it("opens the route of the pin pressed, which leads to the trip", async () => {
    getItinerariesByFilters.mockResolvedValue({ itineraries: ROUTES });
    renderMap();

    fireEvent.click(await screen.findByRole("button", { name: "pin b" }));

    const link = screen.getByRole("link", { name: /Route b/ });
    expect(link).toHaveAttribute("href", "/itinerary/b");
    expect(link.closest("li")).toHaveClass("route-row--selected");
  });

  it("offers to clear the filters when none is found", async () => {
    getItinerariesByFilters.mockResolvedValue({ itineraries: [] });
    const onClearFilters = jest.fn();
    renderMap(onClearFilters);

    fireEvent.click(await screen.findByRole("button", { name: "explore.clearFiltersLink" }));

    expect(onClearFilters).toHaveBeenCalled();
  });

  it("does not offer to clear filters nobody set", async () => {
    getItinerariesByFilters.mockResolvedValue({ itineraries: [] });
    renderMap(jest.fn(), false);

    expect(await screen.findByText("explore.noRoutesOnMap")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "explore.clearFiltersLink" })).not.toBeInTheDocument();
  });

  it("asks again when the routes could not be loaded", async () => {
    getItinerariesByFilters.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ itineraries: ROUTES });
    renderMap();

    fireEvent.click(await screen.findByRole("button", { name: "common.retry" }));

    expect(await screen.findByRole("button", { name: "pin a" })).toBeInTheDocument();
  });
});
