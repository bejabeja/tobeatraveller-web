import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let mockAuthenticated;

let mockBillingOn = false;
jest.mock("react-redux", () => ({
  useSelector: (selector) => selector(),
}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es", changeLanguage: jest.fn() } }) }));
jest.mock("../../store/auth/authSelectors", () => ({ selectIsAuthenticated: () => mockAuthenticated }));
jest.mock("../../store/user/userInfoSelectors", () => ({ selectMe: () => (mockAuthenticated ? { id: "u1", username: "tbat" } : null) }));
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("../../../../shared/src/utils/constants/languages.js"),
  ...jest.requireActual("../../../../shared/src/utils/analyticsEvents.js"),
  selectUnreadCount: () => 0,
  selectBillingConfirmedOn: () => mockBillingOn,
  generateAvatar: (username) => `avatar:${username}`,
}));

jest.mock("../../utils/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("../feedback/FeedbackDialog", () => ({ isOpen }) => (isOpen ? <div role="dialog" aria-label="feedback.title" /> : null));

import { trackEvent } from "../../utils/analytics";
import Navbar from "./Navbar";

const renderNavbar = () => render(<MemoryRouter initialEntries={["/explore"]}><Navbar onOpenSearch={jest.fn()} /></MemoryRouter>);

describe("Navbar signed out on a phone", () => {
  beforeEach(() => { mockAuthenticated = false; });
  afterEach(() => { mockBillingOn = false; });

  // Regression: there was no way to sign up but the URL, and the bottom bar
  // gave the plans a tab while Community had none.
  it("offers to create an account and takes the bottom bar to Community", () => {
    const { container } = renderNavbar();

    expect(within(container.querySelector(".mobile-header")).getByRole("link", { name: "nav.joinFree" }))
      .toHaveAttribute("href", "/register");
    const bottom = within(container.querySelector(".bottom-nav"));
    expect(bottom.getByRole("link", { name: /community.title/ })).toHaveAttribute("href", "/community");
    expect(bottom.queryByRole("link", { name: /nav.subscription/ })).not.toBeInTheDocument();
  });

  // While nothing is charged joining costs nothing, and the phone header had no room to say so but here.
  it("says joining is free while nothing is charged, and only to sign up once payments are on", () => {
    const { container, unmount } = renderNavbar();
    expect(within(container.querySelector(".mobile-header")).getByRole("link", { name: "nav.joinFree" })).toBeInTheDocument();
    unmount();

    mockBillingOn = true;
    const paid = renderNavbar();
    expect(within(paid.container.querySelector(".mobile-header")).getByRole("link", { name: "nav.signUpShort" })).toBeInTheDocument();
  });

  it("offers no \"Help us improve\", which needs an account", () => {
    renderNavbar();

    expect(screen.queryByRole("button", { name: "feedback.entry" })).not.toBeInTheDocument();
  });
});

describe("Navbar signed in", () => {
  beforeEach(() => { mockAuthenticated = true; });

  it("offers no account creation", () => {
    renderNavbar();

    expect(screen.queryByRole("link", { name: "nav.signUpShort" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "nav.joinFree" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "nav.createAccountBtn" })).not.toBeInTheDocument();
  });

  // Regression: a sheet asked first whether to plan by hand or with AI, two forms doing the same.
  it("goes straight to the trip form from the \"+\", with AI one of its steps", () => {
    const { container } = renderNavbar();

    expect(within(container.querySelector(".mobile-header")).getByRole("link", { name: "nav.createTrip" }))
      .toHaveAttribute("href", "/create-itinerary");
    expect(within(container.querySelector(".navbar")).getByRole("link", { name: "nav.createTrip" }))
      .toHaveAttribute("href", "/create-itinerary");
  });

  it("opens \"Help us improve\" from the sidebar", () => {
    const { container } = renderNavbar();

    fireEvent.click(within(container.querySelector(".navbar")).getByRole("button", { name: "feedback.entry" }));

    expect(screen.getByRole("dialog", { name: "feedback.title" })).toBeInTheDocument();
  });
});

describe("Navbar over the home hero", () => {
  beforeEach(() => { mockAuthenticated = false; });

  const renderHome = (props) => render(<MemoryRouter initialEntries={["/"]}><Navbar onOpenSearch={jest.fn()} {...props} /></MemoryRouter>);

  it("floats transparent, with the white logo, over the photo", () => {
    const { container } = renderHome();

    expect(container.querySelector(".marketing-navbar")).toHaveClass("marketing-navbar--transparent");
  });

  // Regression: when the page failed to draw there was no photo, and the white links and logo
  // were left on a white bar, so the menu could not be seen.
  it("is a solid bar when the home page failed to draw and there is no photo behind it", () => {
    const { container } = renderHome({ pageFailed: true });

    expect(container.querySelector(".marketing-navbar")).not.toHaveClass("marketing-navbar--transparent");
  });
});

describe("Navbar on a phone: the tools a tap away", () => {
  const bottomBar = (container) => within(container.querySelector(".bottom-nav"));

  // Regression: the tools used every day on the road were two taps away, inside "Me".
  it("gives the tools a tab of their own, and search a place in the header", () => {
    mockAuthenticated = true;
    const { container } = renderNavbar();

    fireEvent.click(bottomBar(container).getByRole("button", { name: "nav.onTheRoad" }));
    const sheet = screen.getByRole("dialog", { name: "nav.yourTools" });
    expect(within(sheet).getByRole("link", { name: "nav.vanLog" })).toHaveAttribute("href", "/van-log");
    expect(within(sheet).getByRole("link", { name: "nav.lifeDiary" })).toHaveAttribute("href", "/life-diary");

    expect(bottomBar(container).queryByRole("button", { name: "globalSearch.trigger" })).not.toBeInTheDocument();
    expect(within(container.querySelector(".mobile-header")).getByRole("button", { name: "globalSearch.trigger" })).toBeInTheDocument();
  });

  it("closes the sheet on going to a tool, and counts which one", () => {
    mockAuthenticated = true;
    const { container } = renderNavbar();

    fireEvent.click(bottomBar(container).getByRole("button", { name: "nav.onTheRoad" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "nav.yourTools" })).getByRole("link", { name: "nav.supplies" }));

    expect(screen.queryByRole("dialog", { name: "nav.yourTools" })).not.toBeInTheDocument();
    expect(trackEvent).toHaveBeenCalledWith("tool_opened_from_tab_bar", { tool: "/supplies" });
  });

  it("marks the tab while on one of the tools", () => {
    mockAuthenticated = true;
    const { container } = render(<MemoryRouter initialEntries={["/supplies"]}><Navbar onOpenSearch={jest.fn()} /></MemoryRouter>);

    expect(bottomBar(container).getByRole("button", { name: "nav.onTheRoad" })).toHaveClass("active");
  });

  it("keeps search in the bottom bar for whoever is signed out, who has no tools", () => {
    mockAuthenticated = false;
    const { container } = renderNavbar();

    expect(bottomBar(container).getByRole("button", { name: "globalSearch.trigger" })).toBeInTheDocument();
    expect(bottomBar(container).queryByRole("button", { name: "nav.onTheRoad" })).not.toBeInTheDocument();
  });
});

describe("Navbar link to the plans", () => {
  beforeEach(() => { mockAuthenticated = false; });
  afterEach(() => { mockBillingOn = false; });

  // Regression: "Subscription" put people off while the beta is free for everyone, and it was
  // also what the menu said until the API answered, then it changed to "Free beta".
  it("says it is a free beta unless payments are known to be on", () => {
    render(<MemoryRouter initialEntries={["/"]}><Navbar onOpenSearch={jest.fn()} /></MemoryRouter>);

    expect(screen.getByRole("link", { name: "nav.subscriptionBeta" })).toHaveAttribute("href", "/subscription");
    expect(screen.queryByRole("link", { name: "nav.subscription" })).not.toBeInTheDocument();
  });

  it("says subscription once payments are on", () => {
    mockBillingOn = true;
    render(<MemoryRouter initialEntries={["/"]}><Navbar onOpenSearch={jest.fn()} /></MemoryRouter>);

    expect(screen.getByRole("link", { name: "nav.subscription" })).toBeInTheDocument();
  });
});
