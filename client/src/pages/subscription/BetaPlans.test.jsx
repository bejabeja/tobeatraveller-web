import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, vars) => (vars?.count !== undefined ? `${key}:${vars.count}` : vars?.year !== undefined ? `${key}:${vars.year}` : key),
    i18n: { language: "es" },
  }),
}));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: jest.fn() }));

import { usePageMeta } from "../../hooks/usePageMeta";
import BetaPlans from "./BetaPlans";

const renderPage = () => render(<MemoryRouter><BetaPlans /></MemoryRouter>);

describe("BetaPlans", () => {
  it("says it is free right now with everything included, with beta only as a small label", () => {
    renderPage();

    expect(screen.getByText("subscription.betaBadge")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "subscription.betaTitle" })).toBeInTheDocument();
    expect(screen.getByText("subscription.betaSubtitle")).toBeInTheDocument();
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
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(container.textContent).not.toMatch(/ctaStartTrial|ctaSubscribe|ctaCreateAccount/);
    expect(screen.queryByRole("link", { name: /subscription\.cta/ })).not.toBeInTheDocument();
  });

  it("tells whoever signs up during the beta they will have a founder price, without a figure", () => {
    renderPage();

    expect(screen.getByText("subscription.betaFounderPerk")).toBeInTheDocument();
  });

  // Regression: with the plans table gone, nothing showed what the app has inside.
  it("shows what the app has inside, tool by tool, with a screenshot of each", () => {
    renderPage();

    expect(screen.getByText("home.showcaseTitle")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /subscription.featureVanLogTitle/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /subscription.featureAiItineraries/ })).toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAttribute("src", "/images/showcase/es/vanLog.webp");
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
