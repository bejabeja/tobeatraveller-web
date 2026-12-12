import { act, renderHook, waitFor } from "@testing-library/react";
import { CHANGE_KINDS, CHANGE_STATUS, COLLECTIONS } from "@tobeatraveller/shared";

let mockChanges = [];
let mockRefetchAfterSync = () => {};
jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "user-1" }) }));
jest.mock("../offline/useOutbox", () => ({
  useOutbox: () => ({ changes: mockChanges }),
  useRefetchAfterSync: (refetch) => { mockRefetchAfterSync = refetch; },
}));
jest.mock("../services/supplies", () => ({ getShoppingList: jest.fn() }));
jest.mock("../services/vanLogs", () => ({ getVanLogStats: jest.fn(), getExchangeRates: jest.fn() }));

import { getShoppingList } from "../services/supplies";
import { getVanLogStats } from "../services/vanLogs";
import { cacheSet, suppliesCacheKey, vanLogEntriesCacheKey } from "../utils/offlineCache";
import { useVanToday } from "./useVanToday";

const networkError = () => Object.assign(new Error("Failed to fetch"), { isNetworkError: true });

beforeEach(() => {
  localStorage.clear();
  mockChanges = [];
  getVanLogStats.mockRejectedValue(networkError());
  getShoppingList.mockRejectedValue(networkError());
});

it("counts the shopping list kept from the last visit when there is no connection, with what waits to be sent", async () => {
  cacheSet(suppliesCacheKey("user-1"), { shoppingList: [{ id: "s1", name: "Pan", unit: "unit", amount: 1 }], inventory: [] });
  mockChanges = [{
    id: "change-1", collection: COLLECTIONS.SHOPPING_LIST, kind: CHANGE_KINDS.CREATE, entityId: "s2",
    payload: { id: "s2", name: "Agua", category: "drinks", unit: "l", amount: 6 }, status: CHANGE_STATUS.PENDING,
  }];

  const { result } = renderHook(() => useVanToday());

  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.summary.shoppingCount).toBe(2);
});

it("leaves the month and the shopping count out when there is no connection and nothing was kept", async () => {
  const { result } = renderHook(() => useVanToday());

  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.summary.shoppingCount).toBeNull();
  expect(result.current.summary.monthTotals).toBeNull();
});

it("adds up this month from the expenses kept from the last visit when there is no connection", async () => {
  const today = new Date();
  const thisMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  cacheSet(vanLogEntriesCacheKey("user-1"), [
    { id: "e1", category: "fuel", amount: 60, currency: "EUR", entryDate: `${thisMonth}-01` },
    { id: "e2", category: "food", amount: 30, currency: "EUR", entryDate: "2020-01-15" },
  ]);
  mockChanges = [{
    id: "change-1", collection: COLLECTIONS.VAN_LOG, kind: CHANGE_KINDS.CREATE, entityId: "e3",
    payload: { id: "e3", category: "food", amount: 15, currency: "EUR", entryDate: `${thisMonth}-01` }, status: CHANGE_STATUS.PENDING,
  }];

  const { result } = renderHook(() => useVanToday());

  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.summary.monthTotals).toEqual([{ currency: "EUR", total: 75 }]);
});

it("asks for this month again once what waited is sent, instead of leaving it out of the kept copy", async () => {
  const today = new Date();
  const thisMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  cacheSet(vanLogEntriesCacheKey("user-1"), []);
  mockChanges = [{
    id: "change-1", collection: COLLECTIONS.VAN_LOG, kind: CHANGE_KINDS.CREATE, entityId: "e1",
    payload: { id: "e1", category: "parking", amount: 3, currency: "EUR", entryDate: `${thisMonth}-01` }, status: CHANGE_STATUS.PENDING,
  }];
  const { result, rerender } = renderHook(() => useVanToday());
  await waitFor(() => expect(result.current.summary.monthTotals).toEqual([{ currency: "EUR", total: 3 }]));
  mockChanges = [];
  getVanLogStats.mockResolvedValue({ totalsByCurrency: [{ currency: "EUR", total: 3 }] });

  act(() => mockRefetchAfterSync());
  rerender();

  await waitFor(() => expect(result.current.summary.monthTotals).toEqual([{ currency: "EUR", total: 3 }]));
});
