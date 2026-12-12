import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CHANGE_KINDS, CHANGE_STATUS, COLLECTIONS } from "@tobeatraveller/shared";

const USER_ID = "user-1";
let mockChanges = [];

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
  useOutbox: () => ({ changes: mockChanges, pendingCount: mockChanges.length, failedCount: 0, syncing: false }),
  useRefetchAfterSync: jest.fn(),
}));
jest.mock("../../hooks/usePageMeta.js", () => ({ usePageMeta: jest.fn() }));
jest.mock("../../components/vanLevels/VanLevels", () => () => null);
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn(), custom: jest.fn(), dismiss: jest.fn() } }));

import { getInventory, getShoppingList, getSuppliesUsage } from "../../services/supplies";
import { runOrQueue } from "../../offline/outbox";
import { cacheSet, suppliesCacheKey } from "../../utils/offlineCache";
import Supplies from "./Supplies";

const networkError = () => Object.assign(new Error("Failed to fetch"), { isNetworkError: true });
const keptItem = { id: "item-1", name: "Garbanzos", category: "food", amount: 2, unit: "unit" };

const renderPage = () => render(<MemoryRouter><Supplies /></MemoryRouter>);

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  mockChanges = [];
  getShoppingList.mockRejectedValue(networkError());
  getInventory.mockRejectedValue(networkError());
  getSuppliesUsage.mockRejectedValue(networkError());
});

it("shows the shopping list kept from the last visit when there is no connection, and says so", async () => {
  cacheSet(suppliesCacheKey(USER_ID), { shoppingList: [keptItem], inventory: [] });

  renderPage();

  expect(await screen.findByText("Garbanzos")).toBeInTheDocument();
  expect(screen.getByText("common.showingCachedData")).toBeInTheDocument();
});

it("lists a product added without a connection as waiting to be sent", async () => {
  cacheSet(suppliesCacheKey(USER_ID), { shoppingList: [keptItem], inventory: [] });
  mockChanges = [{
    id: "change-1", collection: COLLECTIONS.SHOPPING_LIST, kind: CHANGE_KINDS.CREATE, entityId: "item-2",
    payload: { id: "item-2", name: "Agua", category: "drinks", amount: 6, unit: "l" },
    status: CHANGE_STATUS.PENDING,
  }];

  renderPage();

  expect(await screen.findByText("Agua")).toBeInTheDocument();
  expect(screen.getByText("offline.pendingSync")).toBeInTheDocument();
});

it("adds a product without a connection with its own id, so it is not created twice once sent", async () => {
  cacheSet(suppliesCacheKey(USER_ID), { shoppingList: [keptItem], inventory: [] });
  runOrQueue.mockResolvedValue({ queued: true });
  renderPage();
  await screen.findByText("Garbanzos");

  const input = screen.getByPlaceholderText("supplies.quickAddPlaceholder");
  fireEvent.change(input, { target: { value: "Pan" } });
  fireEvent.submit(input.closest("form"));

  await waitFor(() => expect(runOrQueue).toHaveBeenCalledWith(expect.objectContaining({
    collection: COLLECTIONS.SHOPPING_LIST,
    kind: CHANGE_KINDS.CREATE,
    entityId: "new-item-id",
    payload: expect.objectContaining({ id: "new-item-id", name: "Pan" }),
  })));
});

// Regression: a product never sent lives only in the queue, so deleting it left it on screen.
it("takes a product not yet sent off the list at once when it is deleted", async () => {
  cacheSet(suppliesCacheKey(USER_ID), { shoppingList: [keptItem], inventory: [] });
  mockChanges = [{
    id: "change-1", collection: COLLECTIONS.SHOPPING_LIST, kind: CHANGE_KINDS.CREATE, entityId: "item-2",
    payload: { id: "item-2", name: "Agua", category: "drinks", amount: 6, unit: "l" },
    status: CHANGE_STATUS.PENDING,
  }];
  runOrQueue.mockResolvedValue({ queued: true });
  renderPage();
  const row = (await screen.findByText("Agua")).closest(".supplies__row");

  fireEvent.click(within(row).getByRole("button", { name: "common.moreOptions" }));
  fireEvent.click(within(row).getByRole("menuitem", { name: /common.delete/ }));

  expect(screen.queryByText("Agua")).not.toBeInTheDocument();
});
