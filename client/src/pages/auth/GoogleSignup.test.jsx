import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const mockDispatch = jest.fn();

jest.mock("react-redux", () => ({
  useDispatch: () => mockDispatch,
  useSelector: () => true,
}));
const mockT = (key, vars) => (vars?.email ? `${key}: ${vars.email}` : key);
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT, i18n: { resolvedLanguage: "es" } }) }));
jest.mock("react-hot-toast", () => ({ toast: { error: jest.fn() } }));
jest.mock("../../services/users", () => ({ checkUsernameAvailable: jest.fn().mockResolvedValue(true) }));
jest.mock("../../services/auth", () => ({ getPendingGoogleSignup: jest.fn() }));
jest.mock("../../store/auth/authActions", () => ({
  createUserWithGoogle: jest.fn((signup, onSuccess) => ({ type: "create-with-google", signup, onSuccess })),
  setImageAuthLoaded: jest.fn(),
}));
jest.mock("../../utils/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("../../utils/preloadImg", () => ({ preloadImg: jest.fn() }));

import { toast } from "react-hot-toast";
import { getPendingGoogleSignup } from "../../services/auth";
import { createUserWithGoogle } from "../../store/auth/authActions";
import GoogleSignup from "./GoogleSignup";

const LoginPage = () => <p>login page</p>;
const WelcomePage = () => <p>welcome, then {useLocation().state?.redirectTo ?? "home"}</p>;

const renderGoogleSignup = (path = "/register/google?to=%2Fitinerary%2Fabc") => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/register/google" element={<GoogleSignup />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/welcome" element={<WelcomePage />} />
    </Routes>
  </MemoryRouter>
);

describe("Finishing an account started with Google", () => {
  // jsdom lays nothing out, so it has no scrolling to an element.
  beforeAll(() => { Element.prototype.scrollIntoView = jest.fn(); });

  beforeEach(() => {
    jest.clearAllMocks();
    getPendingGoogleSignup.mockResolvedValue({ email: "paula.smith@gmail.com", name: "Paula Smith", referred: false });
  });

  it("says which Google account it is for and suggests a username from its email", async () => {
    renderGoogleSignup();

    expect(await screen.findByText("auth.googleSignupEmail: paula.smith@gmail.com")).toBeInTheDocument();
    expect(screen.getByLabelText("auth.usernameLabel")).toHaveValue("paula.smith");
    expect(screen.queryByLabelText("auth.passwordLabel")).not.toBeInTheDocument();
  });

  it("does not make the account until the age and the terms are accepted", async () => {
    renderGoogleSignup();
    await screen.findByText("auth.usernameAvailable", {}, { timeout: 2000 });

    fireEvent.click(screen.getByRole("button", { name: "auth.createAccount" }));

    expect(await screen.findByText("errors.termsRequired")).toBeInTheDocument();
    expect(createUserWithGoogle).not.toHaveBeenCalled();
  });

  it("makes it with the username and the consent, then welcomes them before the page they were on", async () => {
    renderGoogleSignup();
    await screen.findByText("auth.usernameAvailable", {}, { timeout: 2000 });
    fireEvent.change(screen.getByLabelText("auth.usernameLabel"), { target: { value: "paula_vanlife" } });
    await screen.findByText("auth.usernameAvailable", {}, { timeout: 2000 });
    screen.getAllByRole("checkbox").forEach((checkbox) => fireEvent.click(checkbox));

    fireEvent.click(screen.getByRole("button", { name: "auth.createAccount" }));

    await waitFor(() => expect(createUserWithGoogle).toHaveBeenCalledTimes(1));
    expect(createUserWithGoogle.mock.calls[0][0]).toMatchObject({
      username: "paula_vanlife", termsAccepted: true, ageConfirmed: true, language: "es",
    });
    act(() => createUserWithGoogle.mock.calls[0][1]());
    expect(await screen.findByText("welcome, then /itinerary/abc")).toBeInTheDocument();
  });

  it("sends them back to log in when the sign-up with Google has run out", async () => {
    getPendingGoogleSignup.mockResolvedValue(null);

    renderGoogleSignup();

    expect(await screen.findByText("login page")).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith("auth.googleSignupExpired");
  });
});
