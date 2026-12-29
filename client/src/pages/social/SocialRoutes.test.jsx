import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let mockAuthenticated = false;
let mockLoaded;

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("../../store/auth/authSelectors", () => ({ selectIsAuthenticated: () => mockAuthenticated }));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: () => {} }));
jest.mock("../../hooks/useVanTrips", () => ({ useVanTrips: () => mockLoaded }));
jest.mock("../../utils/imageUrl", () => ({ optimizedImageUrl: (url) => url }));
jest.mock("../../utils/tripPlace", () => ({ tripPlace: ({ name }) => name }));

import SocialRoutes from "./SocialRoutes";

const route = (id, role) => ({ id, title: `Ruta ${id}`, tripTotalDays: 5, location: { name: "Asturias" }, photoUrl: "foto.jpg", user: { role } });
const renderPage = () => render(<MemoryRouter><SocialRoutes /></MemoryRouter>);

describe("SocialRoutes", () => {
  beforeEach(() => {
    mockAuthenticated = false;
    mockLoaded = { trips: [route("t1", "official"), route("t2", "user")], isLoading: false, hasError: false, retry: jest.fn() };
  });

  it("shows only the routes of the official account, each opening its page", () => {
    renderPage();

    expect(screen.getByRole("link", { name: /Ruta t1/ })).toHaveAttribute("href", "/itinerary/t1");
    expect(screen.queryByText("Ruta t2")).not.toBeInTheDocument();
  });

  it("always leaves a way on, even when the routes could not be loaded", () => {
    mockLoaded = { ...mockLoaded, trips: [], hasError: true };
    renderPage();

    expect(screen.getByText("social.loadError")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /social.allTitle/ })).toHaveAttribute("href", "/explore");
  });

  it("offers an account only to whoever has none", () => {
    const { unmount } = renderPage();
    expect(screen.getByRole("link", { name: "landing.create" })).toHaveAttribute("href", "/register");
    unmount();

    mockAuthenticated = true;
    renderPage();
    expect(screen.queryByRole("link", { name: "landing.create" })).not.toBeInTheDocument();
  });
});
