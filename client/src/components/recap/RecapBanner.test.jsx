import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import RecapBanner from "./RecapBanner.jsx";
import { getMyRecap } from "../../services/recap";

const mockT = (key) => key;
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT }) }));
jest.mock("../../services/recap", () => ({ getMyRecap: jest.fn() }));
let mockUserId;
jest.mock("react-redux", () => ({ useSelector: () => ({ id: mockUserId }) }));
let nextUser = 0;

const renderBanner = () => render(<MemoryRouter><RecapBanner source="passport" /></MemoryRouter>);

describe("RecapBanner", () => {
  beforeEach(() => { nextUser += 1; mockUserId = `user-${nextUser}`; });

  afterEach(() => {
    jest.useRealTimers();
    getMyRecap.mockReset();
  });

  it("leads to the recap in December and January", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-02T10:00:00Z"));
    getMyRecap.mockResolvedValue({ available: true, hasActivity: true });

    renderBanner();

    expect(await screen.findByRole("link")).toHaveAttribute("href", "/recap?from=passport");
  });

  // Regression: "Your 2026 on the road is ready" was shown to an account with no trips.
  it("is not shown when the year has nothing in it", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-02T10:00:00Z"));
    getMyRecap.mockResolvedValue({ available: true, hasActivity: false });

    renderBanner();

    await Promise.resolve();
    expect(getMyRecap).toHaveBeenCalled();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("is not shown when the recap cannot be loaded", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-02T10:00:00Z"));
    getMyRecap.mockRejectedValue(new Error("offline"));

    renderBanner();

    await Promise.resolve();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("asks once for a year that had something in it", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-02T10:00:00Z"));
    getMyRecap.mockResolvedValue({ available: true, hasActivity: true });
    const { unmount } = renderBanner();
    await screen.findByRole("link");
    unmount();

    renderBanner();

    expect(screen.getByRole("link")).toBeInTheDocument();
    expect(getMyRecap).toHaveBeenCalledTimes(1);
  });

  it("asks again for another account on the same device", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-02T10:00:00Z"));
    getMyRecap.mockResolvedValueOnce({ available: true, hasActivity: true });
    const { unmount } = renderBanner();
    await screen.findByRole("link");
    unmount();
    mockUserId = "someone-else";
    getMyRecap.mockResolvedValueOnce({ available: true, hasActivity: false });

    renderBanner();

    await Promise.resolve();
    expect(getMyRecap).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("is not shown out of season, without asking for the recap", () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-09-25T10:00:00Z"));

    renderBanner();

    expect(getMyRecap).not.toHaveBeenCalled();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
