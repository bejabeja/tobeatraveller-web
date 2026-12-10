import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let mockAuthenticated;

jest.mock("react-redux", () => ({
  useSelector: (selector) => selector(),
}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es", changeLanguage: jest.fn() } }) }));
jest.mock("../../store/auth/authSelectors", () => ({ selectIsAuthenticated: () => mockAuthenticated }));
jest.mock("../../store/user/userInfoSelectors", () => ({ selectMe: () => (mockAuthenticated ? { id: "u1", username: "tbat" } : null) }));
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("../../../../shared/src/utils/constants/languages.js"),
  selectUnreadCount: () => 0,
  generateAvatar: (username) => `avatar:${username}`,
}));

jest.mock("../feedback/FeedbackDialog", () => ({ isOpen }) => (isOpen ? <div role="dialog" aria-label="feedback.title" /> : null));

import Navbar from "./Navbar";

const renderNavbar = () => render(<MemoryRouter initialEntries={["/explore"]}><Navbar onOpenSearch={jest.fn()} /></MemoryRouter>);

describe("Navbar signed out on a phone", () => {
  beforeEach(() => { mockAuthenticated = false; });

  // Regression: there was no way to sign up but the URL, and the bottom bar
  // gave the plans a tab while Community had none.
  it("offers to create an account and takes the bottom bar to Community", () => {
    const { container } = renderNavbar();

    expect(within(container.querySelector(".mobile-header")).getByRole("link", { name: "nav.signUpShort" }))
      .toHaveAttribute("href", "/register");
    const bottom = within(container.querySelector(".bottom-nav"));
    expect(bottom.getByRole("link", { name: /community.title/ })).toHaveAttribute("href", "/community");
    expect(bottom.queryByRole("link", { name: /nav.subscription/ })).not.toBeInTheDocument();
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
    expect(screen.queryByRole("link", { name: "nav.createAccountBtn" })).not.toBeInTheDocument();
  });

  // Regression: the sheet was a plain box under the bars fixed to the window,
  // with no way out from the keyboard.
  // Giving the focus back to the button is the browser's, on closing the native dialog.
  it("opens what to create as a dialog with the focus inside, and Escape closes it", () => {
    const { container } = renderNavbar();
    const opener = within(container.querySelector(".mobile-header")).getByRole("button", { name: "nav.createTrip" });
    opener.focus();

    fireEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: "nav.createSheetTitle" });
    expect(dialog).toContainElement(document.activeElement);

    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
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
