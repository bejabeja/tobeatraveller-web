import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Recap from "./Recap.jsx";

const mockT = (key, vars) => (vars?.count != null ? `${key}:${vars.count}` : key);
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: mockT, i18n: { language: "es" } }),
}));

jest.mock("react-redux", () => ({
  useSelector: () => ({ id: "user-1", username: "jane" }),
}));

jest.mock("react-hot-toast", () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));
jest.mock("../../utils/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("../../services/passport", () => ({ getUserPassport: jest.fn() }));
jest.mock("../../services/recap", () => ({ getMyRecap: jest.fn() }));
jest.mock("../../services/referral", () => ({ getMyReferralInfo: jest.fn() }));
jest.mock("../../utils/recapShareImage", () => ({ createRecapShareImage: jest.fn() }));

import { getUserPassport } from "../../services/passport";
import { getMyRecap } from "../../services/recap";
import { getMyReferralInfo } from "../../services/referral";
import { trackEvent } from "../../utils/analytics";
import { createRecapShareImage } from "../../utils/recapShareImage";

const RECAP = {
  available: true,
  year: 2026,
  hasActivity: true,
  countries: { codes: ["PT", "ES"], newCodes: ["PT"], privateCodes: [], top: { code: "PT", days: 20 } },
  daysOnRoad: 87,
  trips: { count: 2, publicCount: 2, longest: { title: "Hokkaido", days: 8 }, longestPublic: { title: "Hokkaido", days: 8 } },
  vanLog: { entries: 40, nights: 25, refuels: 9, liters: 413, kilometers: 3200 },
  spending: [],
  diary: { entries: 0, wouldReturn: 0 },
  bestMoment: null,
  badges: [],
};

const renderRecap = (path = "/recap?from=notification", initialEntries = [path]) => render(
  <MemoryRouter initialEntries={initialEntries} initialIndex={initialEntries.length - 1}>
    <Routes>
      <Route path="/recap" element={<Recap />} />
      <Route path="/profile/:id/passport" element={<p>passport page</p>} />
      <Route path="/notifications" element={<p>notifications page</p>} />
    </Routes>
  </MemoryRouter>
);

describe("Recap page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.URL.createObjectURL = jest.fn(() => "blob:recap");
    global.URL.revokeObjectURL = jest.fn();
    getMyReferralInfo.mockResolvedValue({ referralCode: "jane" });
    createRecapShareImage.mockResolvedValue(new Blob(["png"], { type: "image/png" }));
    getMyRecap.mockResolvedValue(RECAP);
    getUserPassport.mockRejectedValue(new Error("offline"));
  });

  it("goes through the year one slide at a time, only those with something in them", async () => {
    renderRecap();

    expect(await screen.findByText("recap.title")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("recap.next"));
    expect(screen.getByText("recap.statDays:87")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(screen.getByText("recap.statCountries:2")).toBeInTheDocument();
    expect(screen.getByText("Portugal")).toBeInTheDocument();
    expect(screen.getByText("recap.countriesNew:1")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(screen.getByText("recap.kilometersLabel")).toBeInTheDocument();
    // No moment, spending or stamps this year: straight to the card.
    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(await screen.findByRole("region", { name: "recap.shareTitle" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "ArrowLeft" });
    expect(screen.getByText("recap.kilometersLabel")).toBeInTheDocument();
  });

  it("tells the best moment, what was spent and the stamps when there are", async () => {
    getMyRecap.mockResolvedValue({
      ...RECAP,
      bestMoment: { text: "El atardecer", place: "Sagres", date: "2026-09-26" },
      spending: [{ currency: "EUR", total: 140, topCategory: "groceries" }, { currency: "CHF", total: 20, topCategory: "fuel" }],
    });
    getUserPassport.mockResolvedValue({
      countries: [],
      achievements: [
        { id: "explorer", family: "trips", threshold: 1, earnedAt: "2026-09-01", current: 3 },
        { id: "adventurer", family: "trips", threshold: 5, earnedAt: null, current: 3 },
      ],
    });
    renderRecap();
    await screen.findByText("recap.title");

    for (let step = 0; step < 4; step += 1) fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(screen.getByText("El atardecer")).toBeInTheDocument();
    expect(screen.getByText(/Sagres · 26 sept/)).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(screen.getByText(/^140/)).toBeInTheDocument();
    expect(screen.getByText(/^\+ 20/)).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(screen.getByText("recap.stampsFigure")).toBeInTheDocument();
    expect(screen.getByText("badges.nextTip.trips:2")).toBeInTheDocument();
  });

  const currentFill = (container) => container.querySelector(".recap__progress-fill--current");

  it("fills the current slide's bar over its duration and then moves on by itself", async () => {
    const { container } = renderRecap();
    await screen.findByText("recap.title");

    expect(currentFill(container)).toHaveStyle({ animationDuration: "5000ms" });
    fireEvent.animationEnd(currentFill(container));

    expect(screen.getByText("recap.statDays:87")).toBeInTheDocument();
    expect(container.querySelectorAll(".recap__progress-fill--done")).toHaveLength(1);
  });

  // Like other stories: hold to read, a short tap to move on.
  it("pauses while a side of the screen is held, and a hold doesn't move on", async () => {
    const now = jest.spyOn(Date, "now");
    const { container } = renderRecap();
    await screen.findByText("recap.title");
    const nextZone = screen.getByLabelText("recap.next");

    now.mockReturnValue(1000);
    fireEvent.pointerDown(nextZone);
    expect(currentFill(container)).toHaveClass("recap__progress-fill--paused");
    now.mockReturnValue(2000);
    fireEvent.pointerUp(nextZone);
    fireEvent.click(nextZone);

    expect(currentFill(container)).not.toHaveClass("recap__progress-fill--paused");
    expect(screen.getByText("recap.title")).toBeInTheDocument();
    now.mockRestore();
  });

  it("moves on with a short tap", async () => {
    const now = jest.spyOn(Date, "now");
    renderRecap();
    await screen.findByText("recap.title");
    const nextZone = screen.getByLabelText("recap.next");

    now.mockReturnValue(1000);
    fireEvent.pointerDown(nextZone);
    now.mockReturnValue(1100);
    fireEvent.pointerUp(nextZone);
    fireEvent.click(nextZone);

    expect(screen.getByText("recap.statDays:87")).toBeInTheDocument();
    now.mockRestore();
  });

  it("pauses and resumes with the space bar", async () => {
    const { container } = renderRecap();
    await screen.findByText("recap.title");

    fireEvent.keyDown(document, { key: " " });
    expect(currentFill(container)).toHaveClass("recap__progress-fill--paused");
    fireEvent.keyDown(document, { key: " " });
    expect(currentFill(container)).not.toHaveClass("recap__progress-fill--paused");
  });

  // Regression: with the keyboard on a button, Space paused instead of pressing it.
  it("leaves the space bar to the button the keyboard is on", async () => {
    const { container } = renderRecap();
    await screen.findByText("recap.title");

    const isLeftToTheButton = fireEvent.keyDown(screen.getByLabelText("recap.close"), { key: " " });

    expect(isLeftToTheButton).toBe(true);
    expect(currentFill(container)).not.toHaveClass("recap__progress-fill--paused");
  });

  it("pauses while the tab is hidden", async () => {
    const { container } = renderRecap();
    await screen.findByText("recap.title");
    const hidden = jest.spyOn(document, "hidden", "get").mockReturnValue(true);

    fireEvent(document, new Event("visibilitychange"));
    expect(currentFill(container)).toHaveClass("recap__progress-fill--paused");

    hidden.mockReturnValue(false);
    fireEvent(document, new Event("visibilitychange"));
    expect(currentFill(container)).not.toHaveClass("recap__progress-fill--paused");
    hidden.mockRestore();
  });

  it("does not move on by itself from the share slide", async () => {
    const { container } = renderRecap();
    await screen.findByText("recap.title");

    for (let step = 0; step < 4; step += 1) fireEvent.keyDown(document, { key: "ArrowRight" });

    expect(await screen.findByRole("region", { name: "recap.shareTitle" })).toBeInTheDocument();
    expect(currentFill(container)).toBeNull();
  });

  it("ends with the image to share, built from the recap", async () => {
    renderRecap();
    await screen.findByText("recap.title");

    for (let step = 0; step < 4; step += 1) fireEvent.keyDown(document, { key: "ArrowRight" });

    expect(await screen.findByRole("img", { name: "recap.shareTitle" })).toHaveAttribute("src", "blob:recap");
    expect(createRecapShareImage.mock.calls[0][0]).toMatchObject({
      figures: [{ value: 87 }, { value: 2 }, { value: 2 }, { value: 25 }],
      longestTrip: { text: "Hokkaido · recap.days:8" },
    });
    expect(screen.getByText("passport.downloadImage")).toBeInTheDocument();
  });

  // A computer has no stories to share to: the image comes first, and the link after it.
  it("offers a computer the image to download, and then the link", async () => {
    window.matchMedia = jest.fn(() => ({ matches: true }));
    try {
      renderRecap();
      await screen.findByText("recap.title");
      for (let step = 0; step < 4; step += 1) fireEvent.keyDown(document, { key: "ArrowRight" });

      expect(await screen.findByRole("button", { name: "passport.downloadImage" })).toHaveClass("btn--primary");
      expect(screen.getByRole("button", { name: "passport.copyLink" })).toHaveClass("btn--secondary");
      expect(screen.queryByLabelText("passport.linkLabel")).not.toBeInTheDocument();
    } finally {
      delete window.matchMedia;
    }
  });

  // As on the passport image: countries only the owner sees go out only if
  // they choose so, knowing what it reveals.
  describe("with trips and countries only the owner sees", () => {
    const figureOf = (label) => createRecapShareImage.mock.calls.at(-1)[0].figures.find((figure) => figure.label === label);
    const goToShareSlide = async () => {
      renderRecap();
      await screen.findByText("recap.title");
      for (let step = 0; step < 4; step += 1) fireEvent.keyDown(document, { key: "ArrowRight" });
      await screen.findByRole("img", { name: "recap.shareTitle" });
    };

    beforeEach(() => {
      getMyRecap.mockResolvedValue({
        ...RECAP,
        countries: { ...RECAP.countries, codes: ["PT", "ES", "FR"], privateCodes: ["FR"] },
        trips: { ...RECAP.trips, count: 3, longest: { title: "Home", days: 30 } },
      });
    });

    it("leaves them out of the image by default", async () => {
      await goToShareSlide();

      expect(figureOf("recap.statCountries:2")).toBeDefined();
      expect(createRecapShareImage.mock.calls[0][0].longestTrip.text).toBe("Hokkaido · recap.days:8");
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });

    it("adds them when the owner chooses to, saying what that reveals", async () => {
      await goToShareSlide();

      fireEvent.click(screen.getByLabelText("passport.shareIncludePrivate"));

      await waitFor(() => expect(figureOf("recap.statCountries:3")).toBeDefined());
      expect(createRecapShareImage.mock.calls.at(-1)[0].longestTrip.text).toBe("Home · recap.days:30");
      expect(screen.getByRole("status")).toHaveTextContent("recap.cardIncludesPrivate");
    });
  });

  it("offers no choice when every country of the year is public", async () => {
    renderRecap();
    await screen.findByText("recap.title");
    for (let step = 0; step < 4; step += 1) fireEvent.keyDown(document, { key: "ArrowRight" });
    await screen.findByRole("img", { name: "recap.shareTitle" });

    expect(screen.queryByLabelText("passport.shareIncludePrivate")).not.toBeInTheDocument();
  });

  it("records the opening and where it came from", async () => {
    renderRecap();

    await waitFor(() => expect(trackEvent).toHaveBeenCalledWith("recap_opened", { has_activity: true, source: "notification" }));
  });

  it("says so for a year with nothing logged, without a bar filling to nowhere", async () => {
    getMyRecap.mockResolvedValue({ ...RECAP, hasActivity: false });

    const { container } = renderRecap();

    expect(await screen.findByText("recap.empty")).toBeInTheDocument();
    expect(container.querySelector(".recap__progress-fill--current")).toBeNull();
  });

  // Regression: out of season it was one line on an empty screen.
  it("says what the recap will hold out of season, and offers the passport meanwhile", async () => {
    getMyRecap.mockResolvedValue({ available: false });

    renderRecap();

    expect(await screen.findByText("recap.offSeasonTitle")).toBeInTheDocument();
    expect(screen.getByText("recap.offSeasonText")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "recap.offSeasonCta" })).toBeInTheDocument();
    expect(trackEvent).not.toHaveBeenCalled();
  });

  it("goes back to where it was opened from when closed", async () => {
    renderRecap("/recap?from=notification", ["/notifications", "/recap?from=notification"]);
    await screen.findByText("recap.title");

    fireEvent.click(screen.getByLabelText("recap.close"));

    expect(await screen.findByText("notifications page")).toBeInTheDocument();
  });

  // Opened straight from a link: there's nothing to go back to in the app.
  it("goes to the owner's passport when closed with nothing to go back to", async () => {
    renderRecap();
    await screen.findByText("recap.title");

    fireEvent.click(screen.getByLabelText("recap.close"));

    expect(await screen.findByText("passport page")).toBeInTheDocument();
  });

  it("shows an error when the recap cannot be loaded", async () => {
    getMyRecap.mockRejectedValue(new Error("offline"));

    renderRecap();

    expect(await screen.findByText("recap.loadError")).toBeInTheDocument();
  });

  it("lets them try again when the recap cannot be loaded", async () => {
    getMyRecap.mockRejectedValueOnce(new Error("offline"));
    getMyRecap.mockResolvedValueOnce({ available: false, year: 2026 });

    renderRecap();
    fireEvent.click(await screen.findByRole("button", { name: "common.retry" }));

    await waitFor(() => expect(screen.queryByText("recap.loadError")).not.toBeInTheDocument());
    expect(getMyRecap).toHaveBeenCalledTimes(2);
  });
});
