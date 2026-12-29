import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, fallback) => (typeof fallback === "string" ? fallback : key), i18n: { language: "es" } }),
}));
jest.mock("react-redux", () => ({
  useSelector: (selector) => selector({ auth: { user: { id: "user-1" } } }),
}));
jest.mock("../../store/auth/authSelectors", () => ({ selectAuthUser: (state) => state.auth.user }));
jest.mock("../../store/user/userInfoSelectors", () => ({ selectMe: () => null }));
jest.mock("../../services/supplies", () => ({ getShoppingList: jest.fn(), getInventory: jest.fn(), getSuppliesUsage: jest.fn() }));
jest.mock("../../offline/outbox", () => ({ newEntityId: () => "new-item-id", runOrQueue: jest.fn() }));
jest.mock("../../offline/useOutbox", () => ({
  useOutbox: () => ({ changes: [], pendingCount: 0, failedCount: 0, syncing: false }),
  useRefetchAfterSync: jest.fn(),
}));
jest.mock("../../hooks/usePageMeta.js", () => ({ usePageMeta: jest.fn() }));
jest.mock("../../components/vanLevels/VanLevels", () => () => null);
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn(), custom: jest.fn(), dismiss: jest.fn() } }));

import toast from "react-hot-toast";
import { getInventory, getShoppingList, getSuppliesUsage } from "../../services/supplies";
import { runOrQueue } from "../../offline/outbox";
import Supplies from "./Supplies";

const garbanzos = { id: "item-1", name: "Garbanzos", category: "food", amount: 2, unit: "units" };

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  getShoppingList.mockResolvedValue([garbanzos]);
  getInventory.mockResolvedValue([]);
  getSuppliesUsage.mockResolvedValue(null);
  runOrQueue.mockResolvedValue({ queued: false, result: null });
});

// Regression: the notice said it was in the inventory, but it only got there once the undo
// window had passed and the server answered, some six seconds later.
it("puts a product ticked as bought in the inventory at once, while it can still be undone", async () => {
  render(<MemoryRouter><Supplies /></MemoryRouter>);
  fireEvent.click(await screen.findByRole("checkbox", { name: "supplies.markPurchased" }));

  fireEvent.click(screen.getByRole("button", { name: /supplies.inventoryTab/ }));

  expect(screen.getByText("Garbanzos")).toBeInTheDocument();
  expect(runOrQueue).not.toHaveBeenCalled();
});

it("takes it back out of the inventory when the purchase is undone", async () => {
  render(<MemoryRouter><Supplies /></MemoryRouter>);
  const checkbox = await screen.findByRole("checkbox", { name: "supplies.markPurchased" });
  fireEvent.click(checkbox);
  fireEvent.click(checkbox);

  fireEvent.click(screen.getByRole("button", { name: /supplies.inventoryTab/ }));

  expect(screen.queryByText("Garbanzos")).not.toBeInTheDocument();
  expect(toast.dismiss).toHaveBeenCalled();
});

it("keeps it in the inventory without a gap once the purchase is sent", async () => {
  jest.useFakeTimers();
  render(<MemoryRouter><Supplies /></MemoryRouter>);
  fireEvent.click(await screen.findByRole("checkbox", { name: "supplies.markPurchased" }));
  fireEvent.click(screen.getByRole("button", { name: /supplies.inventoryTab/ }));
  getShoppingList.mockResolvedValue([]);
  let answerInventory;
  getInventory.mockReturnValue(new Promise((resolve) => { answerInventory = resolve; }));

  await act(async () => { jest.advanceTimersByTime(5000); });

  expect(screen.getByText("Garbanzos")).toBeInTheDocument();
  await act(async () => answerInventory([{ ...garbanzos, id: "inv-1" }]));
  expect(screen.getByText("Garbanzos")).toBeInTheDocument();
  jest.useRealTimers();
});

// Regression: adding with nothing written did nothing, without saying why.
it("says what is missing when adding with nothing written", async () => {
  render(<MemoryRouter><Supplies /></MemoryRouter>);
  await screen.findByText("Garbanzos");

  fireEvent.click(screen.getByRole("button", { name: "supplies.add" }));

  expect(toast.error).toHaveBeenCalledWith("supplies.quickAddEmpty");
  expect(runOrQueue).not.toHaveBeenCalled();
});

// Regression: "Agua" went under Food, the category beside the field when nothing was picked.
it("files water under water when nothing else was picked, and shows it before adding", async () => {
  runOrQueue.mockResolvedValue({ queued: false, result: { id: "item-2", name: "Agua", category: "water", amount: 1, unit: "units" } });
  render(<MemoryRouter><Supplies /></MemoryRouter>);
  await screen.findByText("Garbanzos");

  fireEvent.change(screen.getByRole("textbox", { name: "supplies.quickAddPlaceholder" }), { target: { value: "Agua" } });
  expect(screen.getByRole("button", { name: "Water" })).toHaveAttribute("aria-pressed", "true");
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "supplies.add" })); });

  expect(runOrQueue).toHaveBeenCalledWith(expect.objectContaining({ payload: expect.objectContaining({ name: "Agua", category: "water" }) }));
});

// Regression: the search box went away when the list got short, but what it hid stayed hidden.
it("keeps the search box in sight while something is searched", async () => {
  getShoppingList.mockResolvedValue(Array.from({ length: 15 }, (_, index) => ({ ...garbanzos, id: `item-${index}`, name: `Lata ${index}` })));
  render(<MemoryRouter><Supplies /></MemoryRouter>);
  fireEvent.change(await screen.findByRole("searchbox", { name: "supplies.searchPlaceholder" }), { target: { value: "Lata 3" } });

  fireEvent.click(screen.getByRole("button", { name: /supplies.inventoryTab/ }));

  expect(screen.getByRole("searchbox", { name: "supplies.searchPlaceholder" })).toHaveValue("Lata 3");
});

// Regression: the lists asked for after the first purchase, arriving last, brought back the second one.
it("does not bring back what was bought when an older answer arrives last", async () => {
  const arroz = { ...garbanzos, id: "item-2", name: "Arroz" };
  getShoppingList.mockResolvedValue([garbanzos, arroz]);
  jest.useFakeTimers();
  render(<MemoryRouter><Supplies /></MemoryRouter>);
  const [first, second] = await screen.findAllByRole("checkbox", { name: "supplies.markPurchased" });
  let answerOlder;
  getShoppingList.mockReturnValueOnce(new Promise((resolve) => { answerOlder = resolve; })).mockResolvedValue([]);
  fireEvent.click(first);
  await act(async () => { jest.advanceTimersByTime(1000); });
  fireEvent.click(second);
  await act(async () => { jest.advanceTimersByTime(4000); });
  await act(async () => { jest.advanceTimersByTime(1000); });

  await act(async () => answerOlder([arroz]));

  expect(screen.queryByText("Arroz")).not.toBeInTheDocument();
  jest.useRealTimers();
});
