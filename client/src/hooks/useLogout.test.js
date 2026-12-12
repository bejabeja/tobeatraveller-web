import { renderHook, act } from "@testing-library/react";

const mockDispatch = jest.fn();
const mockNavigate = jest.fn();
let mockChanges = [];

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch }));
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }));
jest.mock("../store/auth/authActions.js", () => ({ logoutUser: () => "logout-thunk" }));
jest.mock("../offline/useOutbox", () => ({ useOutbox: () => ({ changes: mockChanges }) }));
jest.mock("../components/modal/Modal", () => () => null);

import { useLogout } from "./useLogout";

describe("useLogout", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockChanges = [];
  });

  // Regression: signing out used to go through a "Log out?" window on a page of its own.
  it("signs out and goes to the front page in one go, without asking", async () => {
    mockDispatch.mockResolvedValue(undefined);
    const { result } = renderHook(() => useLogout());

    await act(() => result.current.logout());

    expect(mockDispatch).toHaveBeenCalledWith("logout-thunk");
    expect(mockNavigate).toHaveBeenCalledWith("/");
    expect(result.current.logoutConfirmation.props.isOpen).toBe(false);
  });

  it("goes to the front page only after the session is closed", async () => {
    const order = [];
    mockDispatch.mockImplementation(async () => { order.push("closed"); });
    mockNavigate.mockImplementation(() => order.push("navigated"));
    const { result } = renderHook(() => useLogout());

    await act(() => result.current.logout());

    expect(order).toEqual(["closed", "navigated"]);
  });

  it("asks first when something saved without a connection has not been sent, since signing out loses it", async () => {
    mockChanges = [{ id: "change-1" }];
    const { result } = renderHook(() => useLogout());

    await act(() => result.current.logout());

    expect(mockDispatch).not.toHaveBeenCalled();
    expect(result.current.logoutConfirmation.props).toMatchObject({
      isOpen: true,
      description: "offline.logoutLosesChanges",
    });
  });

  it("signs out once the warning about unsent changes is confirmed", async () => {
    mockChanges = [{ id: "change-1" }];
    mockDispatch.mockResolvedValue(undefined);
    const { result } = renderHook(() => useLogout());
    await act(() => result.current.logout());

    await act(() => result.current.logoutConfirmation.props.onConfirm());

    expect(mockDispatch).toHaveBeenCalledWith("logout-thunk");
    expect(mockNavigate).toHaveBeenCalledWith("/");
  });
});
