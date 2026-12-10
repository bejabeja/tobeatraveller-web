import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
const storeWith = (billingEnabled, loaded = true, failed = false) => configureStore({ reducer: { appConfig: () => ({ billingEnabled, loaded, failed }) } });
import MomentShareDialog from "./MomentShareDialog.jsx";

const mockT = (key, vars) => (vars ? `${key}:${JSON.stringify(vars)}` : key);
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT, i18n: { language: "es" } }) }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));
jest.mock("../../utils/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("../../services/referral", () => ({ getMyReferralInfo: jest.fn() }));
jest.mock("../../utils/momentShareImage", () => ({ createMomentShareImage: jest.fn() }));

import { getMyReferralInfo } from "../../services/referral";
import { trackEvent } from "../../utils/analytics";
import { createMomentShareImage } from "../../utils/momentShareImage";

const OWNER = { id: "u1", username: "jane" };
const renderDialog = (moment, { billingEnabled = true, loaded = true, failed = false, ...props } = {}) => render(
  <Provider store={storeWith(billingEnabled, loaded, failed)}>
    <MomentShareDialog moment={moment} owner={OWNER} isOpen onClose={jest.fn()} onShareWholePassport={jest.fn()} {...props} />
  </Provider>
);

describe("MomentShareDialog", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.URL.createObjectURL = jest.fn(() => "blob:moment");
    global.URL.revokeObjectURL = jest.fn();
    getMyReferralInfo.mockResolvedValue({ referralCode: "jane" });
    createMomentShareImage.mockResolvedValue(new Blob(["png"], { type: "image/png" }));
    delete navigator.canShare;
  });

  it("draws the card of the new country: its flag, its name and whose it is", async () => {
    renderDialog({ kind: "country", code: "IT", isPrivate: false });

    expect(await screen.findByRole("img")).toHaveAttribute("src", "blob:moment");
    expect(createMomentShareImage.mock.calls[0][0]).toMatchObject({
      symbol: "🇮🇹", name: "Italia", title: "passport.momentCountryTitle", username: "jane",
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  // Only the whole passport can be opened on the phone from a QR code.
  it("tells a computer to open the app on the phone, without a QR code", async () => {
    window.matchMedia = jest.fn(() => ({ matches: true }));
    try {
      renderDialog({ kind: "country", code: "IT", isPrivate: false });

      expect(await screen.findByText("passport.downloadImageHintDesktop")).toBeInTheDocument();
      expect(screen.queryByRole("img", { name: "passport.phoneQrLabel" })).toBeNull();
    } finally {
      delete window.matchMedia;
    }
  });

  it("promises the Premium month while billing is on, and the beta reward while every tool is free", async () => {
    const { unmount } = renderDialog({ kind: "country", code: "IT", isPrivate: false });
    expect(await screen.findByText("passport.shareReward")).toBeInTheDocument();
    unmount();

    renderDialog({ kind: "country", code: "IT", isPrivate: false }, { billingEnabled: false });
    expect(await screen.findByText("passport.betaShareReward")).toBeInTheDocument();
    expect(screen.queryByText("passport.shareReward")).not.toBeInTheDocument();
  });

  it("says nothing about the reward until it is known whether billing is on", async () => {
    renderDialog({ kind: "country", code: "IT", isPrivate: false }, { loaded: false });

    await screen.findByRole("img");
    expect(screen.queryByText("passport.shareReward")).not.toBeInTheDocument();
    expect(screen.queryByText("passport.betaShareReward")).not.toBeInTheDocument();
  });

  // Regression: a failed answer counted as "billing off" and promised the month for a launch that may have happened.
  it("keeps the usual promise when the billing setting could not be loaded", async () => {
    renderDialog({ kind: "country", code: "IT", isPrivate: false }, { billingEnabled: false, failed: true });

    expect(await screen.findByText("passport.shareReward")).toBeInTheDocument();
    expect(screen.queryByText("passport.betaShareReward")).not.toBeInTheDocument();
  });

  it("draws the card of a new badge with its emoji and name", async () => {
    renderDialog({ kind: "badge", code: "explorer", isPrivate: false });

    await screen.findByRole("img");
    expect(createMomentShareImage.mock.calls[0][0]).toMatchObject({ symbol: "🧭", name: "badges.explorer.name", title: "passport.momentBadgeTitle" });
  });

  // Only the owner sees it in their passport: sharing the image reveals it.
  it("warns before sharing a country only the owner can see", async () => {
    renderDialog({ kind: "country", code: "IT", isPrivate: true });

    expect(await screen.findByRole("status")).toHaveTextContent("passport.momentPrivateCountry");
  });

  it("links to the owner's passport with their referral code", async () => {
    renderDialog({ kind: "country", code: "IT", isPrivate: false });

    await waitFor(() => expect(screen.getByLabelText("passport.linkLabel")).toHaveValue(`${window.location.origin}/profile/u1/passport?ref=jane`));
  });

  it("lets the owner switch to sharing the whole passport", async () => {
    const onShareWholePassport = jest.fn();
    renderDialog({ kind: "country", code: "IT", isPrivate: false }, { onShareWholePassport });

    fireEvent.click(await screen.findByText("passport.momentFullPassport"));

    expect(onShareWholePassport).toHaveBeenCalled();
  });

  it("records the opening as a moment from a notification", async () => {
    renderDialog({ kind: "badge", code: "explorer", isPrivate: false });

    await waitFor(() => expect(trackEvent).toHaveBeenCalledWith("passport_share_opened", { source: "notification", moment: "badge" }));
  });
});
