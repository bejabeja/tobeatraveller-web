import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let mockPassport = null;
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
jest.mock("../../hooks/useUserPassport", () => ({ useUserPassport: () => ({ passport: mockPassport }) }));
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("@tobeatraveller/shared"),
  summarizePassport: (passport) => passport,
}));

import VisitorProfile from "./VisitorProfile";

const USER = { id: "u9", username: "furgonauta", name: "Furgo Nauta", bio: "Despacio.", about: "Despacio. Y con perro." };
const renderProfile = (props) => render(
  <MemoryRouter><VisitorProfile user={USER} trips={[{ id: "t1", title: "Asturias", tripTotalDays: 7 }]} {...props} /></MemoryRouter>
);

afterEach(() => { mockPassport = null; });

it("counts the countries and stamps, and opens the passport", () => {
  mockPassport = { countryCount: 3, earnedCount: 2 };

  renderProfile();

  expect(screen.getByText("profile.countriesWord")).toHaveTextContent("3");
  expect(screen.getByText("profile.stampsWord")).toHaveTextContent("2");
  expect(screen.getByRole("link", { name: "passport.title" })).toHaveAttribute("href", "/profile/u9/passport");
});

it("does not offer a passport with nothing in it", () => {
  mockPassport = { countryCount: 0, earnedCount: 0 };

  renderProfile();

  expect(screen.queryByRole("link", { name: "passport.title" })).not.toBeInTheDocument();
  expect(screen.queryByText("profile.stampsWord")).not.toBeInTheDocument();
});

// Regression: the short text about them was said twice when the long one starts with it.
it("says once what the short and the long text share", () => {
  renderProfile();

  expect(screen.getAllByText(/Despacio\./)).toHaveLength(1);
});

it("leads to the routes when they have shared none", () => {
  renderProfile({ trips: [] });

  expect(screen.getByRole("link", { name: "search.seeAllRoutes" })).toHaveAttribute("href", "/explore");
});
