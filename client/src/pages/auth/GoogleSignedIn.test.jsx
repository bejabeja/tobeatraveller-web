import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const mockDispatch = jest.fn();

jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("../../store/auth/authActions", () => ({
  finishGoogleSignIn: jest.fn((onSuccess, onFailure) => ({ type: "finish-google", onSuccess, onFailure })),
}));

import { finishGoogleSignIn } from "../../store/auth/authActions";
import GoogleSignedIn from "./GoogleSignedIn";

const renderLanding = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/google/signed-in" element={<GoogleSignedIn />} />
      <Route path="/itinerary/abc" element={<p>the trip</p>} />
      <Route path="/login" element={<p>login page</p>} />
      <Route path="/" element={<p>home</p>} />
    </Routes>
  </MemoryRouter>
);

describe("Back from signing in with Google", () => {
  beforeEach(() => jest.clearAllMocks());

  it("loads the account once and opens the page they were on", async () => {
    mockDispatch.mockImplementation((action) => action.onSuccess());

    renderLanding("/google/signed-in?to=%2Fitinerary%2Fabc");

    expect(await screen.findByText("the trip")).toBeInTheDocument();
    expect(finishGoogleSignIn).toHaveBeenCalledTimes(1);
  });

  // Regression guard: the address could be written by anyone, and "//other.site" would leave the web.
  it("opens the home page instead of another site", async () => {
    mockDispatch.mockImplementation((action) => action.onSuccess());

    renderLanding("/google/signed-in?to=%2F%2Fevil.example.com");

    expect(await screen.findByText("home")).toBeInTheDocument();
  });

  it("goes back to log in when there turned out to be no session", async () => {
    mockDispatch.mockImplementation((action) => action.onFailure());

    renderLanding("/google/signed-in?to=%2Fitinerary%2Fabc");

    expect(await screen.findByText("login page")).toBeInTheDocument();
  });
});
