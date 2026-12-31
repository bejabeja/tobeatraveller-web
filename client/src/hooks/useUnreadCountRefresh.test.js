import { act, renderHook } from "@testing-library/react";

const mockDispatch = jest.fn();
jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch }));
jest.mock("@tobeatraveller/shared", () => ({ refreshUnreadCount: () => "refresh" }));

import { UNREAD_COUNT_REFRESH_MS, useUnreadCountRefresh } from "./useUnreadCountRefresh";

const DATABASE_SLEEPS_AFTER_MS = 5 * 60_000;
const setVisibility = (value) => Object.defineProperty(document, "visibilityState", { value, configurable: true });

beforeEach(() => {
  jest.useFakeTimers();
  mockDispatch.mockClear();
  setVisibility("visible");
});
afterEach(() => {
  jest.useRealTimers();
  delete document.visibilityState;
});

// Regression: a tab left in the background asked every 30 seconds, and the database never slept
// until it ran out of hours and the whole web stopped working.
it("asks nothing while the tab is in the background, and again once it is back", () => {
  renderHook(() => useUnreadCountRefresh(true));
  setVisibility("hidden");
  mockDispatch.mockClear();

  act(() => jest.advanceTimersByTime(UNREAD_COUNT_REFRESH_MS * 4));
  expect(mockDispatch).not.toHaveBeenCalled();

  setVisibility("visible");
  document.dispatchEvent(new Event("visibilitychange"));
  expect(mockDispatch).toHaveBeenCalledTimes(1);
});

it("leaves the database time to sleep while the page is in sight and nobody uses it", () => {
  renderHook(() => useUnreadCountRefresh(true));
  mockDispatch.mockClear();

  act(() => jest.advanceTimersByTime(DATABASE_SLEEPS_AFTER_MS * 2));
  expect(mockDispatch).not.toHaveBeenCalled();

  act(() => jest.advanceTimersByTime(UNREAD_COUNT_REFRESH_MS));
  expect(mockDispatch).toHaveBeenCalledTimes(1);
});

it("asks nothing without an account", () => {
  renderHook(() => useUnreadCountRefresh(false));

  act(() => jest.advanceTimersByTime(UNREAD_COUNT_REFRESH_MS));

  expect(mockDispatch).not.toHaveBeenCalled();
});
