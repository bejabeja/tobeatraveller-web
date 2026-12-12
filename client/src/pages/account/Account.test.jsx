import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let mockState;

jest.mock("react-redux", () => ({
  useSelector: (selector) => selector(mockState),
}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("../../hooks/useLogout", () => ({ useLogout: () => jest.fn() }));
jest.mock("../../store/user/userInfoSelectors", () => ({
  selectMe: (state) => state.me,
  selectMeLoading: (state) => state.meLoading,
}));

import Account from "./Account";

const stateWith = ({ billingEnabled, isPremium = false, loaded = true, failed = false }) => ({
  appConfig: { billingEnabled, loaded, failed },
  me: { id: "u1", username: "tbat", isPremium },
  meLoading: false,
});

const renderAccount = () => render(<MemoryRouter><Account /></MemoryRouter>);

describe("Account", () => {
  // Regression: editing the profile was only reachable from the profile page, not from here.
  it("leads to editing the profile and to the settings", () => {
    mockState = stateWith({ billingEnabled: false });
    renderAccount();

    expect(screen.getByRole("link", { name: /profile.editProfile/ })).toHaveAttribute("href", "/profile/edit/u1");
    expect(screen.getByRole("link", { name: /settings.title/ })).toHaveAttribute("href", "/settings");
  });

  // The tools have their own tab on a phone now: listed here too, they were the same thing twice.
  it("leaves the tools to their own tab", () => {
    mockState = stateWith({ billingEnabled: false });
    renderAccount();

    expect(screen.queryByRole("link", { name: /nav.vanLog/ })).not.toBeInTheDocument();
    expect(screen.queryByText("nav.yourTools")).not.toBeInTheDocument();
  });

  // Regression: before the settings arrived, billing counted as off, so a Premium person saw
  // "Free during the beta" in place of their plan for a moment.
  it("shows neither the beta notice nor a plan card until it is known whether billing is on", () => {
    mockState = stateWith({ billingEnabled: false, loaded: false });

    renderAccount();

    expect(screen.queryByText("subscription.betaNoticeTitle")).not.toBeInTheDocument();
    expect(screen.queryByText("subscription.title")).not.toBeInTheDocument();
  });

  it("tells about the beta and links the plans while billing is off", () => {
    mockState = stateWith({ billingEnabled: false });

    renderAccount();

    expect(screen.getByRole("link", { name: /subscription.betaNoticeTitle/ })).toHaveAttribute("href", "/subscription");
    expect(screen.queryByText("subscription.title")).not.toBeInTheDocument();
  });

  it("describes the invitation card with the beta wording while billing is off", () => {
    mockState = stateWith({ billingEnabled: false });

    renderAccount();

    expect(screen.getByRole("link", { name: /referral.accountCardTitle/ })).toHaveAttribute("href", "/invite");
    expect(screen.getByText("referral.betaAccountCardDesc")).toBeInTheDocument();
    expect(screen.queryByText("referral.accountCardDesc")).not.toBeInTheDocument();
  });

  it("keeps the Premium upsell and the regular invitation text once billing is on", () => {
    mockState = stateWith({ billingEnabled: true });

    renderAccount();

    expect(screen.queryByText("subscription.betaNoticeTitle")).not.toBeInTheDocument();
    expect(screen.getByText("subscription.title")).toBeInTheDocument();
    expect(screen.getByText("referral.accountCardDesc")).toBeInTheDocument();
  });

  // Regression: a failed answer counted as "billing off", so the page said "Free during the beta"
  // and promised the invite months for a launch that may already have happened.
  it("neither tells about the beta nor uses the beta wording when the billing setting could not be loaded", () => {
    mockState = stateWith({ billingEnabled: false, failed: true });

    renderAccount();

    expect(screen.queryByText("subscription.betaNoticeTitle")).not.toBeInTheDocument();
    expect(screen.getByText("referral.accountCardDesc")).toBeInTheDocument();
  });

  it("opens \"Help us improve\" from the list, so anyone can tell the team what fails or what they miss", () => {
    mockState = stateWith({ billingEnabled: false });
    renderAccount();

    fireEvent.click(screen.getByRole("button", { name: "feedback.entry" }));

    expect(screen.getByRole("heading", { name: "feedback.title" })).toBeInTheDocument();
  });
});

describe("installing the site on the phone", () => {
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
  const originalUserAgent = navigator.userAgent;
  const useUserAgent = (userAgent) => Object.defineProperty(window.navigator, "userAgent", { value: userAgent, configurable: true });

  beforeEach(() => {
    window.matchMedia = jest.fn(() => ({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() }));
  });
  afterEach(() => useUserAgent(originalUserAgent));

  // Regression: the site could be installed but nothing offered it, and Safari has no notice of its own.
  it("offers it on an iPhone and shows how to add it to the home screen", () => {
    useUserAgent(IPHONE);
    mockState = stateWith({ billingEnabled: false });
    renderAccount();

    fireEvent.click(screen.getByRole("button", { name: /installApp.title/ }));

    expect(screen.getByText("installApp.appleTitle")).toBeInTheDocument();
    expect(screen.getByText("installApp.appleStepAdd")).toBeInTheDocument();
  });

  it("does not offer it where it is already open as an installed app", () => {
    useUserAgent(IPHONE);
    window.matchMedia = jest.fn((query) => ({ matches: query === "(display-mode: standalone)", addEventListener: jest.fn(), removeEventListener: jest.fn() }));
    mockState = stateWith({ billingEnabled: false });
    renderAccount();

    expect(screen.queryByRole("button", { name: /installApp.title/ })).not.toBeInTheDocument();
  });

  it("does not offer it on a computer", () => {
    mockState = stateWith({ billingEnabled: false });
    renderAccount();

    expect(screen.queryByRole("button", { name: /installApp.title/ })).not.toBeInTheDocument();
  });
});
