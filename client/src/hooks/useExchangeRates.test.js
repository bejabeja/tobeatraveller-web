import { renderHook, waitFor } from "@testing-library/react";

jest.mock("../services/vanLogs", () => ({ getExchangeRates: jest.fn() }));

import { getExchangeRates } from "../services/vanLogs";
import { useExchangeRates } from "./useExchangeRates";

beforeEach(() => jest.clearAllMocks());

describe("useExchangeRates", () => {
  it("gives today's rates from the currency asked", async () => {
    getExchangeRates.mockResolvedValue({ base: "EUR", date: "2026-12-11", rates: { EUR: 1, GBP: 0.8 } });

    const { result } = renderHook(() => useExchangeRates("EUR"));

    await waitFor(() => expect(result.current?.rates.GBP).toBe(0.8));
    expect(getExchangeRates).toHaveBeenCalledWith("EUR");
  });

  it("asks nothing when there is only one currency", () => {
    const { result } = renderHook(() => useExchangeRates(null));

    expect(result.current).toBeNull();
    expect(getExchangeRates).not.toHaveBeenCalled();
  });

  it("gives nothing, without failing, when the rates cannot be had", async () => {
    getExchangeRates.mockRejectedValue(new Error("down"));

    const { result } = renderHook(() => useExchangeRates("EUR"));

    await waitFor(() => expect(getExchangeRates).toHaveBeenCalled());
    expect(result.current).toBeNull();
  });
});
