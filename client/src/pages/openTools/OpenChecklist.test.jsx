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
jest.mock("../../services/packingChecklist", () => ({ createPackingList: jest.fn() }));
jest.mock("../../utils/analytics", () => ({ trackEvent: jest.fn() }));

import { createPackingList } from "../../services/packingChecklist";
import OpenChecklist from "./OpenChecklist";

const renderPage = () => render(<MemoryRouter initialEntries={["/checklist"]}><OpenChecklist /></MemoryRouter>);
const gas = () => screen.getByRole("checkbox", { name: "Gas cerrado" });

describe("OpenChecklist", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    jest.clearAllMocks();
    mockAuthenticated = false;
    createPackingList.mockResolvedValue({ id: "list-1" });
  });

  it("finds what was ticked when coming back, and starts again", () => {
    const { unmount } = renderPage();
    fireEvent.click(gas());
    unmount();

    renderPage();
    expect(gas()).toBeChecked();
    expect(screen.getByText("packingChecklist.count 1/12")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "packingChecklist.restart" }));
    expect(gas()).not.toBeChecked();
  });

  it("asks for an account to save it and, once back with one, saves it by itself with what was ticked", async () => {
    const { unmount } = renderPage();
    fireEvent.click(gas());
    fireEvent.click(screen.getByRole("button", { name: "openTools.checklist.save" }));
    expect(screen.getByRole("link", { name: /auth.continueWithGoogle/ })).toHaveAttribute("href", "/google?to=/checklist");
    expect(createPackingList).not.toHaveBeenCalled();
    unmount();

    mockAuthenticated = true;
    renderPage();

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/packing-checklist/list-1"));
    const [{ items }] = createPackingList.mock.calls[0];
    expect(items).toHaveLength(12);
    expect(items.filter(({ checked }) => checked).map(({ name }) => name)).toEqual(["Gas cerrado"]);
    expect(createPackingList).toHaveBeenCalledTimes(1);
    expect(localStorage).toHaveLength(0);
  });

  it("does not save by itself after closing the window that asks for the account", () => {
    const { unmount } = renderPage();
    fireEvent.click(screen.getByRole("button", { name: "openTools.checklist.save" }));
    fireEvent.click(screen.getByRole("button", { name: "common.close" }));
    unmount();

    mockAuthenticated = true;
    renderPage();
    expect(createPackingList).not.toHaveBeenCalled();
  });

  it("leads to the lists when the free plan has no room, keeping what was ticked", async () => {
    mockAuthenticated = true;
    createPackingList.mockRejectedValue(Object.assign(new Error("cap"), { status: 403, field: "packingListCap" }));
    renderPage();
    fireEvent.click(gas());
    fireEvent.click(screen.getByRole("button", { name: "openTools.checklist.saveToLists" }));

    expect(await screen.findByRole("link", { name: "openTools.checklist.openLists" })).toHaveAttribute("href", "/packing-checklist");
    expect(gas()).toBeChecked();
  });
});
