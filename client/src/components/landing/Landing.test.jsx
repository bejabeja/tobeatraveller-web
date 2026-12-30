import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mockT = (key, values) => (values ? `${key} ${Object.values(values).join(",")}` : key);
const mockI18n = { language: "es" };
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT, i18n: mockI18n }) }));
jest.mock("@tobeatraveller/shared", () => ({
  placeName: (place) => place?.name ?? "",
  ...jest.requireActual("@tobeatraveller/shared/src/utils/tripDays.js"),
  ...jest.requireActual("@tobeatraveller/shared/src/utils/dayLeg.js"),
  ...jest.requireActual("@tobeatraveller/shared/src/utils/formatLocale.js"),
  ...jest.requireActual("@tobeatraveller/shared/src/utils/constants/packingTemplates.js"),
}));
jest.mock("../../utils/tripPlace", () => ({ tripPlace: ({ name }) => name }));
jest.mock("../itineraries/map/TripMap", () => ({ places }) => <div>map: {places.map(({ name }) => name).join(", ")}</div>);
jest.mock("../loadError/LoadError", () => ({ onRetry }) => <button type="button" onClick={onRetry}>retry</button>);
jest.mock("../../hooks/useVanTrips", () => ({ useVanTrips: () => mockVanTrips }));
let mockDraft = null;
jest.mock("../../hooks/useUnfinishedDraft", () => ({ useUnfinishedDraft: () => mockDraft }));
jest.mock("../../services/itinerary", () => ({ getItineraryRoads: jest.fn(() => Promise.resolve([])), getItineraryById: jest.fn() }));

import { getItineraryById } from "../../services/itinerary";
import Landing from "./Landing";

let mockVanTrips;
const asturias = { id: "r1", title: "7 días por Asturias", tripTotalDays: 2, location: { name: "Asturias" }, budget: "600.00", currency: "EUR" };
const place = (name, dayNumber, category = "city") => ({ name, dayNumber, category, latitude: "43.3", longitude: "-5.8" });
const places = [
  place("Oviedo", 1), place("Cudillero", 1), place("Camping cerca de Cudillero", 1, "camping"),
  place("Playa del Silencio", 2), place("Luarca", 2), place("Camping en Luarca", 2, "camping"),
];

const renderLanding = () => render(<MemoryRouter><Landing /></MemoryRouter>);

beforeEach(() => {
  jest.clearAllMocks();
  mockDraft = null;
  mockVanTrips = { trips: [asturias], total: 28, isLoading: false, hasError: false, retry: jest.fn() };
  getItineraryById.mockResolvedValue({ ...asturias, places });
});

it("gives the two ways to start: an account, or looking at routes without one", async () => {
  renderLanding();
  await screen.findByText("map: Oviedo, Cudillero, Camping cerca de Cudillero");

  screen.getAllByRole("link", { name: "landing.create" }).forEach((link) => expect(link).toHaveAttribute("href", "/register"));
  expect(screen.getByRole("link", { name: "landing.browse" })).toHaveAttribute("href", "/explore");
});

it("shows real routes, each opening its page, and how many there are", async () => {
  renderLanding();
  await screen.findByText(/^map:/);

  expect(screen.getByRole("link", { name: /7 días por Asturias/ })).toHaveAttribute("href", "/itinerary/r1");
  expect(screen.getByRole("link", { name: "landing.seeAll 28" })).toHaveAttribute("href", "/explore");
});

it("shows a real route inside, one day at a time", async () => {
  renderLanding();
  fireEvent.click(await screen.findByRole("button", { name: "itinerary.dayHeader 2" }));

  expect(screen.getByRole("heading", { name: "Playa del Silencio → Luarca" })).toBeInTheDocument();
  expect(screen.getByText("Camping en Luarca")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "landing.seeRoute" })).toHaveAttribute("href", "/itinerary/r1");
});

// Regression: it only appeared once the routes had loaded, and pushed down what was being read.
it("keeps the place of the route inside while the routes load", () => {
  mockVanTrips = { trips: [], total: 0, isLoading: true, hasError: false, retry: jest.fn() };
  renderLanding();

  expect(screen.getByText("landing.dayTitle")).toBeInTheDocument();
});

it("goes on without the route inside when it cannot be loaded", async () => {
  getItineraryById.mockRejectedValue(new Error("down"));
  renderLanding();

  await waitFor(() => expect(screen.queryByText("landing.dayTitle")).not.toBeInTheDocument());
  expect(screen.getByText("landing.toolsTitle")).toBeInTheDocument();
});

it("offers to ask again for the routes that could not be loaded", () => {
  mockVanTrips = { trips: [], total: 0, isLoading: false, hasError: true, retry: jest.fn() };
  renderLanding();

  fireEvent.click(screen.getByRole("button", { name: "retry" }));

  expect(mockVanTrips.retry).toHaveBeenCalled();
  expect(screen.queryByText("landing.dayTitle")).not.toBeInTheDocument();
});

it("adds up the sample expenses", async () => {
  renderLanding();
  await screen.findByText(/^map:/);

  const expenses = screen.getByRole("heading", { name: "landing.expensesTitle" }).closest("li");
  expect(within(expenses).getByText(/133,20/)).toBeInTheDocument();
});

it("offers to go on with the route they were changing", async () => {
  mockDraft = { name: "Mi Asturias", path: "/itinerary/r1/draft" };
  renderLanding();
  await screen.findByText(/^map:/);

  expect(screen.getByRole("link", { name: "home.draftContinue" })).toHaveAttribute("href", "/itinerary/r1/draft");
});
