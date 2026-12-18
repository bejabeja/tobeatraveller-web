import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, vars) => (vars?.count !== undefined ? `${key}:${vars.count}` : vars?.year !== undefined ? `${key}:${vars.year}` : key),
  }),
}));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: jest.fn() }));

import BetaPlans from "./BetaPlans";

const renderPage = () => render(<MemoryRouter><BetaPlans /></MemoryRouter>);

describe("BetaPlans", () => {
  it("says every Premium feature is free during the beta", () => {
    renderPage();

    expect(screen.getByText("subscription.betaBadge")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "subscription.betaTitle" })).toBeInTheDocument();
    expect(screen.getByText("subscription.betaKeepNote")).toBeInTheDocument();
  });

  it("previews what Free and Premium include, feature by feature", () => {
    renderPage();

    expect(screen.getByRole("heading", { name: "subscription.betaCompareTitle" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "subscription.compareFree" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "subscription.comparePremium" })).toBeInTheDocument();
  });

  it("shows what each plan will cost and the year they come, with no way to buy or start a trial", () => {
    const { container } = renderPage();

    expect(screen.getByText("subscription.monthlyPriceAmount")).toBeInTheDocument();
    expect(screen.getByText("subscription.annualPriceAmount")).toBeInTheDocument();
    expect(screen.getByText("subscription.annualPerMonth")).toBeInTheDocument();
    expect(screen.getAllByText("subscription.betaComingIn:2027")).toHaveLength(2);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(container.textContent).not.toMatch(/ctaStartTrial|ctaSubscribe|ctaCreateAccount/);
    expect(screen.queryByRole("link", { name: /subscription\.cta/ })).not.toBeInTheDocument();
  });

  it("offers the founder price to whoever signs up during the beta, kept while they stay subscribed", () => {
    renderPage();

    expect(screen.getByText("subscription.founderPlanName")).toBeInTheDocument();
    expect(screen.getByText("subscription.founderPriceAmount")).toBeInTheDocument();
    expect(screen.getByText("subscription.founderBadge")).toBeInTheDocument();
    expect(screen.getByText("subscription.founderNote")).toBeInTheDocument();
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
