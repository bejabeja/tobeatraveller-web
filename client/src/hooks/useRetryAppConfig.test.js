import { renderHook } from "@testing-library/react";

let mockFailed = false;
const mockDispatch = jest.fn();

jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch, useSelector: (selector) => selector() }));
jest.mock("@tobeatraveller/shared", () => ({
  loadAppConfig: () => "load-app-config",
  selectAppConfigFailed: () => mockFailed,
}));

import { useRetryAppConfig } from "./useRetryAppConfig";

beforeEach(() => {
  jest.clearAllMocks();
  mockFailed = false;
});

describe("useRetryAppConfig", () => {
  it("asks again when the connection returns after the settings failed to load", () => {
    mockFailed = true;
    renderHook(() => useRetryAppConfig());

    window.dispatchEvent(new Event("online"));

    expect(mockDispatch).toHaveBeenCalledWith("load-app-config");
  });

  it("asks again when the person comes back to the tab", () => {
    mockFailed = true;
    renderHook(() => useRetryAppConfig());

    document.dispatchEvent(new Event("visibilitychange"));

    expect(mockDispatch).toHaveBeenCalledWith("load-app-config");
  });

  it("does nothing when the settings loaded fine", () => {
    renderHook(() => useRetryAppConfig());

    window.dispatchEvent(new Event("online"));
    document.dispatchEvent(new Event("visibilitychange"));

    expect(mockDispatch).not.toHaveBeenCalled();
  });

  it("stops listening once it unmounts", () => {
    mockFailed = true;
    const { unmount } = renderHook(() => useRetryAppConfig());
    unmount();

    window.dispatchEvent(new Event("online"));

    expect(mockDispatch).not.toHaveBeenCalled();
  });
});
