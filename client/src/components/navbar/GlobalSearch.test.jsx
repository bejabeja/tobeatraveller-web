import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("../../services/itineraries", () => ({ getItinerariesByFilters: jest.fn(), getFeaturedItineraries: jest.fn() }));
jest.mock("../../services/users", () => ({ getAllUsers: jest.fn(), getFeaturedUsers: jest.fn() }));

import { getFeaturedItineraries, getItinerariesByFilters } from "../../services/itineraries";
import { getAllUsers, getFeaturedUsers } from "../../services/users";
import GlobalSearch from "./GlobalSearch";

const TRIP = { id: "t1", title: "Asturias en furgo", location: { name: "Asturias" } };

const search = async (query) => {
  render(<MemoryRouter><GlobalSearch isOpen onClose={jest.fn()} /></MemoryRouter>);
  fireEvent.change(screen.getByPlaceholderText("globalSearch.placeholder"), { target: { value: query } });
};

beforeEach(() => {
  jest.clearAllMocks();
  getFeaturedItineraries.mockResolvedValue([]);
  getFeaturedUsers.mockResolvedValue([]);
  getAllUsers.mockResolvedValue({ users: [] });
});

// Regression: a search that failed said there was nothing by that name, so they gave up looking.
it("says the search failed, not that there are no results, and searches again on retry", async () => {
  getItinerariesByFilters.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ itineraries: [TRIP] });
  await search("astur");

  expect(await screen.findByText("globalSearch.searchFailed", {}, { timeout: 2000 })).toBeInTheDocument();
  expect(screen.queryByText("globalSearch.noResults")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "common.retry" }));

  expect(await screen.findByText("Asturias en furgo", {}, { timeout: 2000 })).toBeInTheDocument();
  expect(screen.queryByText("globalSearch.searchFailed")).not.toBeInTheDocument();
});

it("says there are no results when the search worked and found nothing", async () => {
  getItinerariesByFilters.mockResolvedValue({ itineraries: [] });
  await search("zzz");

  expect(await screen.findByText("globalSearch.noResults", {}, { timeout: 2000 })).toBeInTheDocument();
  expect(screen.queryByText("globalSearch.searchFailed")).not.toBeInTheDocument();
});

it("says the suggestions could not be loaded, not that a search failed, before anything is typed", async () => {
  getFeaturedItineraries.mockRejectedValue(new Error("offline"));
  render(<MemoryRouter><GlobalSearch isOpen onClose={jest.fn()} /></MemoryRouter>);

  expect(await screen.findByText("globalSearch.suggestionsFailed", {}, { timeout: 2000 })).toBeInTheDocument();
  expect(screen.queryByText("globalSearch.searchFailed")).not.toBeInTheDocument();
});
