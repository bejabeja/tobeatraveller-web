import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let mockAuthenticated = false;
const mockNavigate = jest.fn();

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, vars) => (vars ? `${key} ${Object.values(vars).join("/")}` : key), i18n: { language: "es" } }),
}));
jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("react-router-dom", () => ({ ...jest.requireActual("react-router-dom"), useNavigate: () => mockNavigate }));
jest.mock("../../store/auth/authSelectors", () => ({ selectIsAuthenticated: () => mockAuthenticated }));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: () => {} }));
jest.mock("../../utils/visitCount", () => ({ countChecklistSaved: jest.fn(), countCalculatorSaved: jest.fn() }));
jest.mock("../../services/auth", () => ({ googleSignInUrl: ({ returnTo }) => `/google?to=${returnTo}` }));

import OpenCalculator from "./OpenCalculator";

const renderPage = () => render(<MemoryRouter initialEntries={["/calculadora"]}><OpenCalculator /></MemoryRouter>);
const box = (name) => screen.getByLabelText(`openTools.calculator.fields.${name}`);
const save = () => screen.getByRole("button", { name: "openTools.calculator.save" });
const total = () => document.querySelector(".open-tool__cost-total").textContent.replace(/\s/g, " ");

describe("OpenCalculator", () => {
  beforeEach(() => {
    sessionStorage.clear();
    jest.clearAllMocks();
    mockAuthenticated = false;
  });

  it("starts with an example and works it out again as it is changed", () => {
    renderPage();
    expect(box("fuelPrice")).toHaveValue("1,55");
    expect(total()).toBe("503 €");

    fireEvent.change(box("kilometres"), { target: { value: "" } });
    expect(total()).toBe("336 €");

    fireEvent.change(box("kilometres"), { target: { value: "1.200" } });
    expect(total()).toBe("503 €");
  });

  it("asks for an account and, once back with one, starts a trip with that budget and those nights", async () => {
    const { unmount } = renderPage();
    fireEvent.change(box("nights"), { target: { value: "10" } });
    fireEvent.click(save());
    expect(screen.getByRole("link", { name: /auth.continueWithGoogle/ })).toHaveAttribute("href", "/google?to=/calculadora");
    unmount();

    mockAuthenticated = true;
    renderPage();
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/create-itinerary", { state: { withAI: false, budget: 647, nights: 10 } }));
  });

  it("goes straight to the trip with an account", () => {
    mockAuthenticated = true;
    renderPage();
    fireEvent.click(save());

    expect(mockNavigate).toHaveBeenCalledWith("/create-itinerary", { state: { withAI: false, budget: 503, nights: 7 } });
  });
});
