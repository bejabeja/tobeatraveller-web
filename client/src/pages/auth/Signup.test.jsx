import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";

const mockDispatch = jest.fn();

let mockAuthError = null;
let mockBillingConfirmedOn = null;

jest.mock("react-redux", () => ({
  useDispatch: () => mockDispatch,
  useSelector: (selector) => {
    if (selector.name === "selectAuthError") return mockAuthError;
    if (selector.name === "selectBillingConfirmedOn") return mockBillingConfirmedOn;
    return true;
  },
}));
// The same t on every render, like the real one: a new one would run the effects that depend on it each time.
const mockT = (key) => key;
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT, i18n: { resolvedLanguage: "es" } }) }));
jest.mock("../../services/users", () => ({ checkUsernameAvailable: jest.fn().mockResolvedValue(true) }));
jest.mock("../../store/auth/authActions", () => ({
  createUser: jest.fn((user) => ({ type: "create", user })),
  setImageAuthLoaded: jest.fn(),
}));
jest.mock("../../utils/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("../../utils/preloadImg", () => ({ preloadImg: jest.fn() }));

import { createUser } from "../../store/auth/authActions";
import Signup from "./Signup";

const renderSignup = (path = "/register") => render(<MemoryRouter initialEntries={[path]}><Signup /></MemoryRouter>);

// Waits for the username check: the button stays disabled while it runs.
const fillAndSubmit = async (password = "secret123") => {
  fireEvent.change(screen.getByLabelText("auth.emailLabel"), { target: { value: "ana@example.com" } });
  fireEvent.change(screen.getByLabelText("auth.usernameLabel"), { target: { value: "ana" } });
  fireEvent.change(screen.getByLabelText("auth.passwordLabel"), { target: { value: password } });
  screen.getAllByRole("checkbox").forEach((checkbox) => fireEvent.click(checkbox));
  await screen.findByText("auth.usernameAvailable", {}, { timeout: 2000 });
  fireEvent.click(screen.getByRole("button", { name: "auth.createAccount" }));
};

describe("Signup invite code", () => {
  beforeEach(() => jest.clearAllMocks());

  // Regression: everyone saw an invite code field, though most people come without one.
  it("keeps the code field behind a link when no invite link brought one", () => {
    renderSignup();

    expect(screen.queryByLabelText("referral.signupCodeLabel")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "referral.signupCodeToggle" }));

    expect(screen.getByLabelText("referral.signupCodeLabel")).toBeInTheDocument();
  });

  it("fills in the code of the invite link it came from", () => {
    renderSignup("/register?ref=tbat");

    expect(screen.getByLabelText("referral.signupCodeLabel")).toHaveValue("tbat");
  });

  // Regression: on the web the code could only come from the link, so
  // someone who opened the site on their own lost the invitation.
  it("sends a code typed by hand", async () => {
    renderSignup();

    fireEvent.click(screen.getByRole("button", { name: "referral.signupCodeToggle" }));
    fireEvent.change(screen.getByLabelText("referral.signupCodeLabel"), { target: { value: " tbat " } });
    await fillAndSubmit();

    await waitFor(() => expect(createUser).toHaveBeenCalled());
    expect(createUser.mock.calls[0][0].referralCode).toBe("tbat");
  });

  it("signs up without a code when none is given", async () => {
    renderSignup();

    await fillAndSubmit();

    await waitFor(() => expect(createUser).toHaveBeenCalled());
    expect(createUser.mock.calls[0][0].referralCode).toBeUndefined();
  });
});

describe("Signup password", () => {
  beforeEach(() => jest.clearAllMocks());

  // Regression-in-waiting: it used to take 6 characters, which is guessed in minutes.
  it("does not create the account with a password of 7 characters, and says what it needs", async () => {
    renderSignup();

    await fillAndSubmit("secret1");

    expect(await screen.findAllByText("validation.passwordMin")).not.toHaveLength(0);
    expect(createUser).not.toHaveBeenCalled();
  });

  it("creates the account with a password of 8 characters", async () => {
    renderSignup();

    await fillAndSubmit("secret12");

    await waitFor(() => expect(createUser).toHaveBeenCalled());
  });

  // The password can be shown while typed: asking for it twice was one more field for nothing.
  it("asks for the password once", async () => {
    renderSignup();

    expect(screen.queryByLabelText("auth.confirmPasswordLabel")).not.toBeInTheDocument();
    await fillAndSubmit("secret12");

    await waitFor(() => expect(createUser).toHaveBeenCalled());
    expect(createUser.mock.calls[0][0]).not.toHaveProperty("confirmPassword");
  });
});

describe("Signup: what the API turned down", () => {
  afterEach(() => { mockAuthError = null; });

  // Regression: matched by the API's English words, the error left its field when they changed.
  it("puts a taken username next to its field, whatever the API's words", () => {
    mockAuthError = { status: 409, field: "username", message: "Ese nombre ya está cogido" };

    renderSignup();

    expect(screen.getByText("auth.usernameNotAvailable")).toBeInTheDocument();
  });

  it("puts an email in use next to its field", () => {
    mockAuthError = { status: 409, field: "email", message: "Email in use" };

    renderSignup();

    expect(screen.getByText("auth.emailInUse")).toBeInTheDocument();
  });
});

// Regression: a like signed out led to "Welcome back", not to creating an account, and said nothing of why.
it("says why it asks for an account when someone came from a like", () => {
  render(
    <MemoryRouter initialEntries={[{ pathname: "/register", state: { redirectTo: "/itinerary/abc", reason: "like" } }]}>
      <Signup />
    </MemoryRouter>
  );

  expect(screen.getByText("auth.joinReason.like")).toBeInTheDocument();
});

// Regression: going back from the welcome page showed the sign-up form again.
it("leaves no sign-up page behind to go back to", async () => {
  createUser.mockImplementationOnce((user, onCreated) => { onCreated(); return { type: "create", user }; });
  const Welcome = () => { const navigate = useNavigate(); return <button type="button" onClick={() => navigate(-1)}>back</button>; };
  render(
    <MemoryRouter initialEntries={["/explore", "/register"]} initialIndex={1}>
      <Routes>
        <Route path="/explore" element={<p>explore page</p>} />
        <Route path="/register" element={<Signup />} />
        <Route path="/welcome" element={<Welcome />} />
      </Routes>
    </MemoryRouter>
  );
  await fillAndSubmit();
  fireEvent.click(await screen.findByRole("button", { name: "back" }));

  await waitFor(() => expect(screen.getByText("explore page")).toBeInTheDocument());
});

describe("Signup while nothing is charged", () => {
  afterEach(() => {
    mockBillingConfirmedOn = null;
  });

  it("says it is free right now with a special price for joining now, with a link to what it includes", () => {
    renderSignup();

    expect(screen.getByText(/auth.betaFounderNote/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "auth.betaFounderLink" })).toHaveAttribute("href", "/subscription");
  });

  it("says nothing of it once the paid plans have started", () => {
    mockBillingConfirmedOn = "2027-03-01";

    renderSignup();

    expect(screen.queryByText(/auth.betaFounderNote/)).not.toBeInTheDocument();
  });
});

describe("Signup with Google", () => {
  it("passes on the invite of the link it came from", () => {
    renderSignup("/register?ref=paula");

    expect(screen.getByRole("link", { name: "auth.continueWithGoogle" }).getAttribute("href")).toMatch(/\/auth\/google\?ref=paula$/);
  });
});
