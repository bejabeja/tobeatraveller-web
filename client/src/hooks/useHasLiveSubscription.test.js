import { renderHook, waitFor } from "@testing-library/react";

jest.mock("../services/subscription", () => ({ getMySubscription: jest.fn() }));

import { getMySubscription } from "../services/subscription";
import { useHasLiveSubscription } from "./useHasLiveSubscription";

beforeEach(() => jest.clearAllMocks());

describe("useHasLiveSubscription", () => {
  it("answers yes for a subscription that is still running", async () => {
    getMySubscription.mockResolvedValue({ status: "trialing", cancelAtPeriodEnd: false });

    const { result } = renderHook(() => useHasLiveSubscription(true));

    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).toBe(true));
  });

  it("answers no for a subscription that is over, or none", async () => {
    getMySubscription.mockResolvedValueOnce({ status: "canceled" }).mockResolvedValueOnce(null);

    const over = renderHook(() => useHasLiveSubscription(true));
    await waitFor(() => expect(over.result.current).toBe(false));

    const none = renderHook(() => useHasLiveSubscription(true));
    await waitFor(() => expect(none.result.current).toBe(false));
  });

  it("answers no, without failing, when the subscription cannot be read", async () => {
    getMySubscription.mockRejectedValue(new Error("down"));

    const { result } = renderHook(() => useHasLiveSubscription(true));

    await waitFor(() => expect(result.current).toBe(false));
  });

  it("does not ask when there is nothing to check, as for someone signed out", () => {
    const { result } = renderHook(() => useHasLiveSubscription(false));

    expect(result.current).toBe(false);
    expect(getMySubscription).not.toHaveBeenCalled();
  });
});
