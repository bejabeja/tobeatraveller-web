import { StrictMode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";

let mockAuthError = null;

jest.mock("react-redux", () => ({
  useDispatch: () => jest.fn(),
  useSelector: (selector) => (selector.name === "selectAuthError" ? mockAuthError : true),
}));
// The same t on every render, like the real one: a new one would run the effects that depend on it each time.
const mockT = (key) => key;
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT }) }));
jest.mock("../../components/navbar/LanguageSwitcher", () => () => null);
jest.mock("../../store/auth/authActions", () => ({ loginUser: jest.fn(), setImageAuthLoaded: jest.fn() }));
jest.mock("../../utils/preloadImg", () => ({ preloadImg: jest.fn() }));
jest.mock("../../utils/devBuild", () => ({ IS_DEV_BUILD: false }));
jest.mock("react-hot-toast", () => ({ toast: { error: jest.fn() } }));

import { toast } from "react-hot-toast";
import { loginUser } from "../../store/auth/authActions";
import { returnToState } from "../../utils/returnTo";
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

// Regression: going back from the page they signed in for showed the sign-in form again.
it("leaves no sign-in page behind to go back to", async () => {
  loginUser.mockImplementationOnce((data, onSignedIn) => { onSignedIn(); return { type: "login" }; });
  const Page = () => { const navigate = useNavigate(); return <button type="button" onClick={() => navigate(-1)}>back</button>; };
  render(
    <MemoryRouter initialEntries={["/explore", { pathname: "/login", state: { redirectTo: "/create-itinerary" } }]} initialIndex={1}>
      <Routes>
        <Route path="/explore" element={<p>explore page</p>} />
        <Route path="/login" element={<Login />} />
        <Route path="/create-itinerary" element={<Page />} />
      </Routes>
    </MemoryRouter>
  );
  fireEvent.change(screen.getByLabelText("auth.emailLabel"), { target: { value: "ana@example.com" } });
  fireEvent.change(screen.getByLabelText("auth.passwordLabel"), { target: { value: "secret123" } });
  fireEvent.click(screen.getByRole("button", { name: "auth.signIn" }));
  fireEvent.click(await screen.findByRole("button", { name: "back" }));

  await waitFor(() => expect(screen.getByText("explore page")).toBeInTheDocument());
});

// Regression: back from the trip they signed in from opened the same trip again.
it("goes back to the page that asked for an account, leaving no second copy of it", async () => {
  loginUser.mockImplementationOnce((data, onSignedIn) => { onSignedIn(); return { type: "login" }; });
  const Trip = () => { const navigate = useNavigate(); return <button type="button" onClick={() => navigate(-1)}>back from the trip</button>; };
  render(
    <MemoryRouter initialEntries={["/explore", "/itinerary/abc", { pathname: "/login", state: returnToState({ pathname: "/itinerary/abc" }, "like") }]} initialIndex={2}>
      <Routes>
        <Route path="/explore" element={<p>explore page</p>} />
        <Route path="/login" element={<Login />} />
        <Route path="/itinerary/abc" element={<Trip />} />
      </Routes>
    </MemoryRouter>
  );
  fireEvent.change(screen.getByLabelText("auth.emailLabel"), { target: { value: "ana@example.com" } });
  fireEvent.change(screen.getByLabelText("auth.passwordLabel"), { target: { value: "secret123" } });
  fireEvent.click(screen.getByRole("button", { name: "auth.signIn" }));
  fireEvent.click(await screen.findByRole("button", { name: "back from the trip" }));

  await waitFor(() => expect(screen.getByText("explore page")).toBeInTheDocument());
});

// Regression: after switching to sign-up, the sign-in form stayed behind, and going back reached it again.
it("leaves no sign-in page behind when they switch to creating an account", () => {
  const SignUp = () => { const navigate = useNavigate(); return <button type="button" onClick={() => navigate(-1)}>back from sign-up</button>; };
  render(
    <MemoryRouter initialEntries={["/itinerary/abc", { pathname: "/login", state: returnToState({ pathname: "/itinerary/abc" }) }]} initialIndex={1}>
      <Routes>
        <Route path="/itinerary/abc" element={<p>the trip</p>} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<SignUp />} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.click(screen.getByRole("link", { name: /auth.createAccountLink/ }));
  fireEvent.click(screen.getByRole("button", { name: "back from sign-up" }));

  expect(screen.getByText("the trip")).toBeInTheDocument();
});

describe("Login with Google", () => {
  beforeEach(() => jest.clearAllMocks());

  it("offers to continue with Google, coming back to the page that needed an account", () => {
    renderLogin(returnToState({ pathname: "/itinerary/abc" }, "like"));

    expect(screen.getByRole("link", { name: "auth.continueWithGoogle" }).getAttribute("href"))
      .toMatch(/\/auth\/google\?returnTo=%2Fitinerary%2Fabc$/);
  });

  // StrictMode runs the effect twice, as development does: the notice still shows once.
  it("says once that it did not work when Google sent them back without signing in", () => {
    render(
      <StrictMode>
        <MemoryRouter initialEntries={["/login?google=failed"]}>
          <Routes><Route path="/login" element={<Login />} /></Routes>
        </MemoryRouter>
      </StrictMode>
    );

    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith("auth.googleFailed");
  });

  it("says nothing when they come to log in as usual", () => {
    renderLogin();

    expect(toast.error).not.toHaveBeenCalled();
  });

  const renderBackFromGoogle = (search) => render(
    <MemoryRouter initialEntries={[`/login${search}`]}>
      <Routes><Route path="/login" element={<Login />} /></Routes>
    </MemoryRouter>
  );

  it("asks for the password when the email has an account Google cannot open", () => {
    renderBackFromGoogle("?google=use-password");

    expect(toast.error).toHaveBeenCalledWith("auth.googleUsePassword");
  });

  // Regression: cancelling at Google lost the page that needed an account.
  it("says nothing when they cancelled at Google, and still offers to go back where they were", () => {
    renderBackFromGoogle("?google=cancelled&to=%2Fitinerary%2Fabc");

    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "auth.continueWithGoogle" }).getAttribute("href"))
      .toMatch(/returnTo=%2Fitinerary%2Fabc$/);
  });

  it("does not take them to another site from the address", () => {
    renderBackFromGoogle("?google=cancelled&to=%2F%2Fevil.example.com");

    expect(screen.getByRole("link", { name: "auth.continueWithGoogle" }).getAttribute("href")).not.toMatch(/evil/);
  });
});
