import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const mockDispatch = jest.fn();

jest.mock("react-redux", () => ({
  useDispatch: () => mockDispatch,
  useSelector: () => true,
}));
const mockT = (key, vars) => (vars?.email ? `${key}: ${vars.email}` : key);
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT, i18n: { resolvedLanguage: "es" } }) }));
jest.mock("react-hot-toast", () => ({ toast: { error: jest.fn() } }));
jest.mock("../../services/auth", () => ({ getPendingGoogleSignup: jest.fn(), googleSignInUrl: jest.fn(() => "https://api.test/auth/google") }));
jest.mock("../../store/auth/authActions", () => ({
  createUserWithGoogle: jest.fn((signup, onSuccess) => ({ type: "create-with-google", signup, onSuccess })),
}));
jest.mock("../../utils/analytics", () => ({ trackEvent: jest.fn() }));

import { toast } from "react-hot-toast";
import { getPendingGoogleSignup, googleSignInUrl } from "../../services/auth";
import { createUserWithGoogle } from "../../store/auth/authActions";
import { rememberTermsSeen, takeTermsSeen } from "../../utils/googleSignupTerms";
import GoogleSignup from "./GoogleSignup";

const LoginPage = () => <p>login page</p>;

const renderGoogleSignup = (path = "/register/google?to=%2Fitinerary%2Fabc") => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/register/google" element={<GoogleSignup />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/itinerary/abc" element={<p>the trip</p>} />
    </Routes>
  </MemoryRouter>
);

describe("Finishing an account started with Google", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    sessionStorage.clear();
    getPendingGoogleSignup.mockResolvedValue({ email: "paula.smith@gmail.com", name: "Paula Smith", referralCode: null });
  });

  it("says which Google account it is for, with no password to choose", async () => {
    renderGoogleSignup();

    expect(await screen.findByText("auth.googleSignupEmail: paula.smith@gmail.com")).toBeInTheDocument();
    expect(screen.queryByLabelText("auth.passwordLabel")).not.toBeInTheDocument();
  });

  it("offers to start again with another Google account", async () => {
    renderGoogleSignup();

    expect(await screen.findByRole("link", { name: "auth.useAnotherGoogleAccount" })).toBeInTheDocument();
  });

  // Regression: someone invited by a friend who chose another Google account lost the invitation.
  it("keeps the invitation when another Google account is chosen", async () => {
    getPendingGoogleSignup.mockResolvedValue({ email: "paula.smith@gmail.com", name: "Paula Smith", referralCode: "friend" });

    renderGoogleSignup();
    await screen.findByRole("link", { name: "auth.useAnotherGoogleAccount" });

    expect(googleSignInUrl).toHaveBeenCalledWith(expect.objectContaining({ referralCode: "friend" }));
  });

  it("tells the terms first to whoever came from the sign-in page, where they are not", async () => {
    renderGoogleSignup();

    expect(await screen.findByText("auth.signupTerms")).toBeInTheDocument();
    expect(createUserWithGoogle).not.toHaveBeenCalled();
  });

  it("makes the account and opens the page they were on", async () => {
    renderGoogleSignup();

    fireEvent.click(await screen.findByRole("button", { name: "auth.createAccount" }));

    await waitFor(() => expect(createUserWithGoogle).toHaveBeenCalledTimes(1));
    expect(createUserWithGoogle.mock.calls[0][0]).toMatchObject({ termsAccepted: true, ageConfirmed: true, language: "es" });
    act(() => createUserWithGoogle.mock.calls[0][1]());
    expect(await screen.findByText("the trip")).toBeInTheDocument();
  });

  it("makes it straight away for whoever had the terms in front when choosing Google, once", async () => {
    rememberTermsSeen(true);

    renderGoogleSignup();

    await waitFor(() => expect(createUserWithGoogle).toHaveBeenCalledTimes(1));
    expect(takeTermsSeen()).toBe(false);
  });

  it("sends them back to log in when the sign-up with Google has run out", async () => {
    getPendingGoogleSignup.mockResolvedValue(null);

    renderGoogleSignup();

    expect(await screen.findByText("login page")).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith("auth.googleSignupExpired");
  });
});
