import { renderHook, waitFor } from "@testing-library/react";

jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "user-1" }) }));
jest.mock("../services/packingChecklist", () => ({ getPackingLists: jest.fn() }));
jest.mock("../services/lifeDiary", () => ({ getLifeDiaryEntries: jest.fn() }));
jest.mock("../offline/useOutbox", () => ({ useOutbox: () => ({ changes: [] }) }));

import { getLifeDiaryEntries } from "../services/lifeDiary";
import { getPackingLists } from "../services/packingChecklist";
import { cacheGet, cacheSet, lifeDiaryCacheKey } from "../utils/offlineCache";
import { useToolsSummary } from "./useToolsSummary";

const networkError = () => Object.assign(new Error("Failed to fetch"), { isNetworkError: true });

beforeEach(() => localStorage.clear());

it("gives what the diary and the lists have, each on its own when the other fails", async () => {
  getPackingLists.mockRejectedValue(new Error("down"));
  getLifeDiaryEntries.mockResolvedValue({ entries: [{ id: "last" }], totalCount: 8 });

  const { result } = renderHook(() => useToolsSummary());

  await waitFor(() => expect(result.current.lists).toBeNull());
  expect(result.current.diaryEntries).toEqual([{ id: "last" }]);
});

it("leaves the pages the diary kept for when there is no connection as they were", async () => {
  cacheSet(lifeDiaryCacheKey("user-1"), [{ id: "last" }, { id: "before" }]);
  getPackingLists.mockResolvedValue({ lists: [] });
  getLifeDiaryEntries.mockResolvedValue({ entries: [{ id: "new" }], totalCount: 3 });
  const { result } = renderHook(() => useToolsSummary());
  await waitFor(() => expect(result.current.diaryEntries).toEqual([{ id: "new" }]));

  expect(cacheGet(lifeDiaryCacheKey("user-1"))).toHaveLength(2);
});

it("shows the last entry kept when there is no connection", async () => {
  cacheSet(lifeDiaryCacheKey("user-1"), [{ id: "last" }]);
  getPackingLists.mockRejectedValue(networkError());
  getLifeDiaryEntries.mockRejectedValue(networkError());

  const { result } = renderHook(() => useToolsSummary());

  await waitFor(() => expect(result.current.diaryEntries).toEqual([{ id: "last" }]));
});
