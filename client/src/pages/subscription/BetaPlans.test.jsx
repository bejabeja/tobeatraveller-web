import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, vars) => (vars?.count !== undefined ? `${key}:${vars.count}` : vars?.year !== undefined ? `${key}:${vars.year}` : key),
    i18n: { language: "es" },
  }),
}));
let mockAuthenticated = true;
jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("../../store/auth/authSelectors", () => ({ selectIsAuthenticated: () => mockAuthenticated }));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: jest.fn() }));

import { usePageMeta } from "../../hooks/usePageMeta";
import BetaPlans from "./BetaPlans";

const renderPage = () => render(<MemoryRouter><BetaPlans /></MemoryRouter>);

describe("BetaPlans", () => {
  it("says it is free right now with everything included", () => {
    renderPage();

    expect(screen.getByRole("heading", { name: "subscription.betaAllFree" })).toBeInTheDocument();
    expect(screen.getByText("subscription.betaIncluded")).toBeInTheDocument();
  });

  // Regression: the limits of a free plan still to come read as if the app were limited today.
  it("shows no table of free plan limits while everything is included", () => {
    renderPage();

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "subscription.compareFree" })).not.toBeInTheDocument();
  });

  // Regression: three prices for something free today confused whoever came from the campaign.
  it("shows no price while nothing is charged, and nothing to buy or start a trial with", () => {
    const { container } = renderPage();

    expect(container.textContent).not.toMatch(/PriceAmount|annualPerMonth/);
    expect(screen.queryByRole("button", { name: /subscription/ })).not.toBeInTheDocument();
    expect(container.textContent).not.toMatch(/ctaStartTrial|ctaSubscribe|ctaCreateAccount/);
    expect(screen.queryByRole("link", { name: /subscription\.cta/ })).not.toBeInTheDocument();
  });

  it("tells whoever signs up during the beta they will have a founder price, without a figure", () => {
    renderPage();

    expect(screen.getByText("subscription.betaFounderPerk")).toBeInTheDocument();
  });

  it("offers an account only to whoever has none", () => {
    const { unmount } = renderPage();
    expect(screen.queryByRole("link", { name: "nav.joinFree" })).not.toBeInTheDocument();
    unmount();

    mockAuthenticated = false;
    renderPage();
    expect(screen.getByRole("link", { name: "nav.joinFree" })).toHaveAttribute("href", "/register");
    mockAuthenticated = true;
  });

  // Regression: the browser tab still said "Premium plans" on a page that only says it is free.
  it("titles the browser tab as free, not as the Premium plans", () => {
    renderPage();

    expect(usePageMeta).toHaveBeenCalledWith(expect.objectContaining({ title: "subscription.betaMetaTitle" }));
  });

  it("points to the contact page for questions", () => {
    renderPage();

    expect(screen.getByRole("link", { name: "subscription.helpLink" })).toHaveAttribute("href", "/contact");
  });

  // Regression: the footer asked about billing in a beta where nothing is charged.
  it("asks about the beta, not about billing, before the contact link", () => {
    const { container } = renderPage();

    expect(container.textContent).toContain("subscription.betaHelpText");
    expect(container.textContent).not.toContain("subscription.helpText");
  });

  // Regression: signed in, "Manage subscription" showed and opened a portal that failed, while nothing is charged.
  it("offers nothing to manage while nothing is charged", () => {
    renderPage();

    expect(screen.queryByText("subscription.manageLink")).not.toBeInTheDocument();
    expect(screen.queryByText("subscription.manageHint")).not.toBeInTheDocument();
  });
});
