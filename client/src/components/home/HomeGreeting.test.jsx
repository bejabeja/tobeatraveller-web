import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let mockUnread = 0;
jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, vars) => `${key}:${vars?.username ?? vars?.count ?? ""}` }) }));
jest.mock("@tobeatraveller/shared", () => ({ ...jest.requireActual("@tobeatraveller/shared"), selectUnreadCount: () => mockUnread }));
jest.mock("../../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "u1", username: "tbat" }) }));
jest.mock("../../store/user/userInfoSelectors", () => ({ selectMe: () => null }));

import HomeGreeting from "./HomeGreeting";

const renderGreeting = () => render(<MemoryRouter><HomeGreeting /></MemoryRouter>);

// Regression: until the full profile arrived the greeting read "Hello, !".
it("greets by name before the full profile has loaded", () => {
  renderGreeting();

  expect(screen.getByRole("heading")).toHaveTextContent("home.heroGreeting:tbat");
});

it("says with words, not only a dot, that there are new notifications", () => {
  mockUnread = 2;

  renderGreeting();

  expect(screen.getByRole("link", { name: "nav.notifications:, notifications.newCount:2" })).toHaveAttribute("href", "/notifications");
});
