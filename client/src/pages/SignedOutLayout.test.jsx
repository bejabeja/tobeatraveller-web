import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import SignedOutLayout from "./SignedOutLayout";

let mockAuth;
jest.mock("react-redux", () => ({ useSelector: (selector) => selector({ auth: mockAuth }) }));

const app = (state) => (
  <MemoryRouter initialEntries={[{ pathname: "/login", state }]}>
    <Routes>
      <Route element={<SignedOutLayout />}>
        <Route path="/login" element={<p>login page</p>} />
      </Route>
      <Route path="/" element={<p>home page</p>} />
      <Route path="/recap" element={<p>recap page</p>} />
    </Routes>
  </MemoryRouter>
);

// Regression: the form to sign in was shown to who already was.
it("takes who is already signed in to the home page", () => {
  mockAuth = { isAuthenticated: true };
  render(app());

  expect(screen.getByText("home page")).toBeInTheDocument();
});

it("takes them to the page they were going to", () => {
  mockAuth = { isAuthenticated: true };
  render(app({ redirectTo: "/recap" }));

  expect(screen.getByText("recap page")).toBeInTheDocument();
});

it("leaves the way back to the page itself for who signs in there", () => {
  mockAuth = { isAuthenticated: false };
  const { rerender } = render(app());
  mockAuth = { isAuthenticated: true };
  rerender(app());

  expect(screen.getByText("login page")).toBeInTheDocument();
});
