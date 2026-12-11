import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

let mockAuthError = null;

jest.mock("react-redux", () => ({
  useDispatch: () => jest.fn(),
  useSelector: (selector) => (selector.name === "selectAuthError" ? mockAuthError : true),
}));
// The same t on every render, like the real one: a new one would run the effects that depend on it each time.
const mockT = (key) => key;
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT }) }));
jest.mock("../../store/auth/authActions", () => ({ loginUser: jest.fn(), setImageAuthLoaded: jest.fn() }));
jest.mock("../../utils/preloadImg", () => ({ preloadImg: jest.fn() }));
jest.mock("../../utils/devBuild", () => ({ IS_DEV_BUILD: false }));

import Login from "./Login";

const SignupPage = () => <p>sign up, back to {useLocation().state?.redirectTo}</p>;

const renderLogin = (state) => render(
  <MemoryRouter initialEntries={[{ pathname: "/login", state }]}>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<SignupPage />} />
    </Routes>
  </MemoryRouter>
);

describe("Login, reached from something that needs an account", () => {
  // Regression: a visitor who pressed "Like" landed here with no word about why.
  it("says why an account is needed", () => {
    renderLogin({ redirectTo: "/itinerary/abc", reason: "like" });

    expect(screen.getByText("auth.joinReason.like")).toBeInTheDocument();
  });

  it("says nothing more when opened on its own", () => {
    renderLogin(undefined);

    expect(screen.queryByText("auth.joinReason.like")).not.toBeInTheDocument();
  });

  // Regression: creating the account instead lost the page they came from.
  it("brings them back to that page after creating an account instead", () => {
    renderLogin({ redirectTo: "/itinerary/abc", reason: "like" });

    fireEvent.click(screen.getByRole("link", { name: /auth.createAccountLink/ }));

    expect(screen.getByText("sign up, back to /itinerary/abc")).toBeInTheDocument();
  });
});

describe("Login: a wrong email or password", () => {
  afterEach(() => { mockAuthError = null; });

  // Regression: matched by the API's English words, the error left the field when they changed.
  it("says so next to the password, whatever the API's words", () => {
    mockAuthError = { status: 401, message: "Credenciales incorrectas" };

    renderLogin(undefined);

    expect(screen.getByText("auth.invalidCredentials")).toBeInTheDocument();
  });

  it("does not blame the password when the server failed", () => {
    mockAuthError = { status: 500, message: "Login failed" };

    renderLogin(undefined);

    expect(screen.queryByText("auth.invalidCredentials")).not.toBeInTheDocument();
  });
});
