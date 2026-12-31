import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";

let mockAuthenticated;

let mockBillingOn = false;
let mockRole = "user";
const mockChangeLanguage = jest.fn();
jest.mock("react-redux", () => ({
  useSelector: (selector) => selector(),
}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es", changeLanguage: mockChangeLanguage } }) }));
jest.mock("../../store/auth/authSelectors", () => ({ selectIsAuthenticated: () => mockAuthenticated }));
jest.mock("../../store/user/userInfoSelectors", () => ({ selectMe: () => (mockAuthenticated ? { id: "u1", username: "tbat", role: mockRole } : null), selectMyItineraries: () => [{ id: "mine" }] }));
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("../../../../shared/src/utils/constants/languages.js"),
  ...jest.requireActual("../../../../shared/src/utils/analyticsEvents.js"),
  ...jest.requireActual("../../../../shared/src/utils/roles.js"),
  selectUnreadCount: () => 0,
  selectBillingConfirmedOn: () => mockBillingOn,
  generateAvatar: (username) => `avatar:${username}`,
}));

jest.mock("../feedback/FeedbackDialog", () => ({ isOpen }) => (isOpen ? <div role="dialog" aria-label="feedback.title" /> : null));

import Navbar from "./Navbar";

const renderNavbar = () => render(<MemoryRouter initialEntries={["/explore"]}><Navbar /></MemoryRouter>);

describe("Navbar signed out on a phone", () => {
  beforeEach(() => { mockAuthenticated = false; });
  afterEach(() => { mockBillingOn = false; });

  // Regression: there was no way to sign up but the URL, and the bottom bar
  // gave the plans a tab.
  it("offers to create an account and leaves the people to a tab of Explore", () => {
    const { container } = renderNavbar();

    expect(within(container.querySelector(".mobile-header")).getByRole("link", { name: "nav.joinFree" }))
      .toHaveAttribute("href", "/register");
    const bottom = within(container.querySelector(".bottom-nav"));
    expect(bottom.getByRole("link", { name: /nav.explore/ })).toHaveAttribute("href", "/explore");
    expect(bottom.queryByRole("link", { name: /community/ })).not.toBeInTheDocument();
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
  afterEach(() => { mockRole = "user"; });

  it.each(["admin", "superadmin"])("takes a %s to the internal panel", (role) => {
    mockRole = role;
    renderNavbar();

    expect(screen.getByRole("link", { name: "admin.dashboardTitle" })).toHaveAttribute("href", "/internal");
  });

  it("does not show the internal panel to a traveller", () => {
    renderNavbar();

    expect(screen.queryByRole("link", { name: "admin.dashboardTitle" })).not.toBeInTheDocument();
  });

  it("offers no account creation", () => {
    renderNavbar();

    expect(screen.queryByRole("link", { name: "nav.signUpShort" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "nav.joinFree" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "nav.createAccountBtn" })).not.toBeInTheDocument();
  });

  // Regression: a sheet asked first whether to plan by hand or with AI, two forms doing the same.
  it("asks what to add from the middle of the bottom bar, each thing with its way in", () => {
    const { container } = renderNavbar();

    fireEvent.click(within(container.querySelector(".bottom-nav")).getByRole("button", { name: "nav.add" }));

    const sheet = screen.getByRole("dialog", { name: "addSheet.title" });
    expect(within(sheet).getAllByRole("link").map((link) => link.getAttribute("href")))
      .toEqual(["/create-itinerary", "/van-log", "/supplies", "/life-diary", "/vehicle"]);
    fireEvent.click(within(sheet).getByRole("link", { name: /addSheet.expense/ }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("goes straight to the trip form from the sidebar", () => {
    const { container } = renderNavbar();

    expect(within(container.querySelector(".navbar")).getByRole("link", { name: "nav.createTrip" }))
      .toHaveAttribute("href", "/create-itinerary");
  });

  it("opens \"Help us improve\" from the sidebar", () => {
    const { container } = renderNavbar();

    fireEvent.click(within(container.querySelector(".navbar")).getByRole("button", { name: "feedback.entry" }));

    expect(screen.getByRole("dialog", { name: "feedback.title" })).toBeInTheDocument();
  });
});

describe("Navbar for whoever has no account", () => {
  beforeEach(() => { mockAuthenticated = false; });

  const renderAt = (path) => render(<MemoryRouter initialEntries={[path]}><Navbar /></MemoryRouter>);
  const phoneHeader = (container) => within(container.querySelector(".mobile-header"));

  it("leaves the landing its own buttons: only signing in at the top, and no bottom bar", () => {
    const { container } = renderAt("/");

    expect(phoneHeader(container).getByRole("link", { name: "nav.login" })).toHaveAttribute("href", "/login");
    expect(phoneHeader(container).queryByRole("link", { name: /nav.joinFree|nav.signUpShort/ })).not.toBeInTheDocument();
    expect(container.querySelector(".bottom-nav")).not.toBeInTheDocument();
  });

  it("offers to create the account and to move around on the other pages", () => {
    const { container } = renderAt("/explore");

    expect(phoneHeader(container).getByRole("link", { name: /nav.joinFree|nav.signUpShort/ })).toHaveAttribute("href", "/register");
    expect(container.querySelector(".bottom-nav")).toBeInTheDocument();
  });

  // Its own button already asks for the account: two orange ones, and this one lost the way back.
  it("only offers to log in over a copied route", () => {
    const { container } = renderAt("/itinerary/r1/draft");

    expect(phoneHeader(container).getByRole("link", { name: "nav.login" })).toBeInTheDocument();
    expect(phoneHeader(container).queryByRole("link", { name: /nav.joinFree|nav.signUpShort/ })).not.toBeInTheDocument();
  });
});

describe("Navbar on a phone: the menu for whoever has no account", () => {
  beforeEach(() => { mockAuthenticated = false; });

  const openMenuAt = (path) => {
    const { container } = render(<MemoryRouter initialEntries={[path]}><Navbar /></MemoryRouter>);
    fireEvent.click(within(container.querySelector(".mobile-header")).getByRole("button", { name: "nav.menu" }));
    return within(screen.getByRole("dialog"));
  };

  // Regression: the plans could only be reached from the footer, and the home had no menu.
  it.each(["/", "/explore", "/search", "/subscription", "/itinerary/r1/draft"])("leads from %s to every page", (path) => {
    const menu = openMenuAt(path);

    const pages = within(menu.getByRole("navigation")).getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(pages).toEqual(["/explore", "/subscription", "/checklist", "/calculadora", "/contact"]);
    expect(menu.getByRole("link", { name: "nav.login" })).toHaveAttribute("href", "/login");
    expect(menu.getByRole("link", { name: "nav.createAccountBtn" })).toHaveAttribute("href", "/register");
  });

  it("closes on going to a page", () => {
    fireEvent.click(openMenuAt("/").getByRole("link", { name: "footer.plans" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("changes the language", () => {
    fireEvent.click(openMenuAt("/").getByRole("button", { name: "Català" }));

    expect(mockChangeLanguage).toHaveBeenCalledWith("ca");
  });

  it("is not there with an account, which has its own", () => {
    mockAuthenticated = true;
    render(<MemoryRouter initialEntries={["/terms"]}><Navbar /></MemoryRouter>);

    expect(screen.queryByRole("button", { name: "nav.menu" })).not.toBeInTheDocument();
  });
});

const GoBack = () => {
  const navigate = useNavigate();
  return <button type="button" onClick={() => navigate(-1)}>go back</button>;
};

// Regression: with the gesture to go back, the window stayed open over the page before.
describe("Navbar on a phone: going back with a window open", () => {
  it.each([["the menu", false, "nav.menu"], ["what to add", true, "nav.add"]])("closes %s", (_name, signedIn, button) => {
    mockAuthenticated = signedIn;
    render(<MemoryRouter initialEntries={["/terms", "/itinerary/r1"]} initialIndex={1}><Navbar /><GoBack /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: button }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.click(screen.getByText("go back"));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("Navbar on a phone: the bar with the logo", () => {
  const phoneHeader = (path) => render(<MemoryRouter initialEntries={[path]}><Navbar /></MemoryRouter>).container.querySelector(".mobile-header");

  it.each(["/", "/notifications", "/explore", "/explore/people", "/search", "/@jane", "/profile/u1", "/profile/u1/followers", "/profile/u1/passport", "/profile/edit/u1", "/settings", "/invite", "/subscription", "/contact", "/tools", "/van-log", "/supplies", "/life-diary", "/vehicle", "/packing-checklist", "/packing-checklist/l1"])("leaves %s its own top when signed in", (path) => {
    mockAuthenticated = true;

    expect(phoneHeader(path)).not.toBeInTheDocument();
  });

  it("stays on the terms", () => {
    mockAuthenticated = true;

    expect(phoneHeader("/terms")).toBeInTheDocument();
  });

  it("stays for whoever has no account, as it is where one is offered", () => {
    mockAuthenticated = false;

    expect(phoneHeader("/explore")).toBeInTheDocument();
  });
});

describe("Navbar on a phone: the tools a tap away", () => {
  const bottomBar = (container) => within(container.querySelector(".bottom-nav"));

  // Regression: the tools used every day on the road were two taps away, inside "Me".
  it("gives the tools a tab of their own, and search a place in the header", () => {
    mockAuthenticated = true;
    const { container } = render(<MemoryRouter initialEntries={["/terms"]}><Navbar /></MemoryRouter>);

    expect(bottomBar(container).getByRole("link", { name: "nav.tools" })).toHaveAttribute("href", "/tools");
    expect(bottomBar(container).queryByRole("link", { name: "globalSearch.trigger" })).not.toBeInTheDocument();
    expect(within(container.querySelector(".mobile-header")).getByRole("link", { name: "globalSearch.trigger" })).toHaveAttribute("href", "/search");
  });

  it("has five tabs signed in", () => {
    mockAuthenticated = true;
    const { container } = renderNavbar();

    const tabs = Array.from(container.querySelectorAll(".bottom-nav__item"));
    expect(tabs).toHaveLength(5);
    expect(tabs[2]).toHaveAccessibleName("nav.add");
  });

  it("marks the tab while on one of the tools", () => {
    mockAuthenticated = true;
    const { container } = render(<MemoryRouter initialEntries={["/supplies"]}><Navbar /></MemoryRouter>);

    expect(bottomBar(container).getByRole("link", { name: "nav.tools" })).toHaveClass("active");
  });

  it("keeps search in the bottom bar for whoever is signed out, who has no tools", () => {
    mockAuthenticated = false;
    const { container } = renderNavbar();

    expect(bottomBar(container).getByRole("link", { name: "globalSearch.trigger" })).toHaveAttribute("href", "/search");
    expect(bottomBar(container).queryByRole("link", { name: "nav.tools" })).not.toBeInTheDocument();
  });
});

describe("Navbar narrow, on a tablet", () => {
  beforeEach(() => {
    mockAuthenticated = true;
    window.matchMedia = (query) => ({ matches: query.includes("max-width: 1023px"), addEventListener: jest.fn(), removeEventListener: jest.fn() });
  });
  afterEach(() => { delete window.matchMedia; });

  it("says under each icon what it is, in a name that fits", () => {
    const { container } = renderNavbar();

    expect(within(container.querySelector(".navbar")).getByRole("link", { name: "nav.packingChecklistShort" })).toHaveAttribute("href", "/packing-checklist");
  });
});

describe("Navbar on a phone: the profile", () => {
  it.each(["/profile/u1", "/profile/u1/passport", "/settings", "/contact"])("opens their own profile, and marks it on %s", (path) => {
    mockAuthenticated = true;
    const { container } = render(<MemoryRouter initialEntries={[path]}><Navbar /></MemoryRouter>);

    const tab = within(container.querySelector(".bottom-nav")).getByRole("link", { name: "nav.profile" });

    expect(tab).toHaveAttribute("href", "/profile/u1");
    expect(tab).toHaveClass("active");
  });
});

describe("Navbar signed in on a computer", () => {
  beforeEach(() => { mockAuthenticated = true; });

  const isExploreMarked = (path) => {
    const { container, unmount } = render(<MemoryRouter initialEntries={[path]}><Navbar /></MemoryRouter>);
    const isMarked = within(container.querySelector(".navbar")).getByRole("link", { name: "nav.explore" }).classList.contains("active");
    unmount();
    return isMarked;
  };

  // These pages have no way back of their own there: the menu says where they are.
  it("keeps Explore marked on what opens from it, and not on what is their own", () => {
    ["/explore/people", "/search", "/itinerary/t9", "/profile/u9", "/@viajera"].forEach((path) => expect(isExploreMarked(path)).toBe(true));
    ["/", "/itinerary/mine", "/itinerary/edit/t9", "/profile/u1", "/profile/edit/u1", "/van-log"].forEach((path) => expect(isExploreMarked(path)).toBe(false));
  });
});
