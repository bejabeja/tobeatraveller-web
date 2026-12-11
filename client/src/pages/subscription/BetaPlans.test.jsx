import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, vars) => (vars?.count !== undefined ? `${key}:${vars.count}` : vars?.year !== undefined ? `${key}:${vars.year}` : key),
  }),
}));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: jest.fn() }));
jest.mock("../../services/subscription", () => ({ createPortalSession: jest.fn() }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { error: jest.fn() } }));

import { createPortalSession } from "../../services/subscription";
import BetaPlans from "./BetaPlans";

const renderPage = (props = {}) => render(<MemoryRouter><BetaPlans {...props} /></MemoryRouter>);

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

  it("points to the contact page for questions", () => {
    renderPage();

    expect(screen.getByRole("link", { name: "subscription.helpLink" })).toHaveAttribute("href", "/contact");
  });

  it("lets someone who still pays open the page to manage or cancel the subscription", async () => {
    createPortalSession.mockReturnValue(new Promise(() => {}));
    renderPage({ canManageSubscription: true });

    fireEvent.click(screen.getByRole("button", { name: "subscription.manageLink" }));

    expect(createPortalSession).toHaveBeenCalled();
    expect(await screen.findByRole("button", { name: "subscription.ctaLoading" })).toBeDisabled();
  });
});
