import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let mockBillingEnabled = true;
let mockAppConfig = {};

jest.mock("react-redux", () => ({
  useSelector: (selector) => selector({ appConfig: { billingEnabled: mockBillingEnabled, loaded: true, failed: false, ...mockAppConfig } }),
}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock("../../services/referral", () => ({ getMyReferralInfo: jest.fn() }));

import { getMyReferralInfo } from "../../services/referral";
import Referral from "./Referral";

const INVITES = [
  { id: "i1", status: "rewarded", referredUser: { username: "ana", avatarUrl: null } },
  { id: "i2", status: "pending", referredUser: { username: "leo", avatarUrl: null } },
];

describe("Referral page", () => {
  beforeEach(() => {
    mockBillingEnabled = true;
    mockAppConfig = {};
  });

  it("says what both get, and offers ways to share the link", async () => {
    getMyReferralInfo.mockResolvedValue({ referralCode: "tbat", invited: 0, rewarded: 0, invites: [] });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    await screen.findByText("tbat");
    expect(screen.getByText("referral.subtitle")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "referral.copyButton" })).toBeEnabled();
    expect(screen.getByRole("link", { name: /referral.shareByWhatsApp/ }).getAttribute("href"))
      .toContain(encodeURIComponent("/register?ref=tbat"));
  });

  // Regression: a username with "&" cut the link short, and the invite did not count.
  it("keeps the whole code in the link when the username has symbols", async () => {
    getMyReferralInfo.mockResolvedValue({ referralCode: "ana&leo", invited: 0, rewarded: 0, invites: [] });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    await screen.findByText("ana&leo");
    expect(screen.getByRole("link", { name: /referral.shareByWhatsApp/ }).getAttribute("href"))
      .toContain(encodeURIComponent("/register?ref=ana%26leo"));
  });

  // Signing up in the app there is no link to follow.
  it("gives the code to type when signing up from the app", async () => {
    getMyReferralInfo.mockResolvedValue({ referralCode: "tbat", invited: 0, rewarded: 0, invites: [] });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    expect(await screen.findByText("tbat")).toBeInTheDocument();
  });

  // Regression: before the first invite the months earned were not shown at all. Only they are:
  // "0 invited" beside them would only discourage.
  it("shows the months earned before the first invite, with a nudge to make one", async () => {
    getMyReferralInfo.mockResolvedValue({ referralCode: "tbat", invited: 0, rewarded: 0, monthsEarned: 0, monthsWaiting: 0, ownReward: null, invites: [] });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    expect(await screen.findByText("referral.firstInviteHint")).toBeInTheDocument();
    expect(screen.getByText("referral.statsRewarded")).toBeInTheDocument();
    expect(screen.queryByText("referral.statsInvited")).not.toBeInTheDocument();
  });

  it("shows who was invited and whether their month was unlocked", async () => {
    getMyReferralInfo.mockResolvedValue({ referralCode: "tbat", invited: 2, rewarded: 1, invites: INVITES });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    expect(await screen.findByText("@ana")).toBeInTheDocument();
    expect(screen.getByText("referral.inviteStatusRewarded")).toBeInTheDocument();
    expect(screen.getByText("referral.inviteStatusPending")).toBeInTheDocument();
    expect(screen.queryByText("referral.firstInviteHint")).not.toBeInTheDocument();
  });

  // Regression-in-waiting: an invite that gave the referrer nothing, for being over the monthly limit, said "Premium unlocked".
  it("does not say a month was unlocked for an invite that gave nothing because of the monthly limit", async () => {
    getMyReferralInfo.mockResolvedValue({
      referralCode: "tbat", invited: 1, rewarded: 0,
      invites: [{ id: "i3", status: "capped", referredUser: { username: "eva", avatarUrl: null } }],
    });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    expect(await screen.findByText("referral.inviteStatusCapped")).toBeInTheDocument();
    expect(screen.queryByText("referral.inviteStatusRewarded")).not.toBeInTheDocument();
  });

  // Regression-in-waiting: the invite rule has a monthly cap, and the page promised a month per friend with no mention of it.
  it("tells how many rewards can be earned in a month", async () => {
    getMyReferralInfo.mockResolvedValue({ referralCode: "tbat", invited: 0, rewarded: 0, invites: [], monthlyRewardLimit: 10 });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    expect(await screen.findByText("referral.monthlyLimitNote")).toBeInTheDocument();
  });

  // Regression-in-waiting: a failed load left disabled buttons and an empty link, with only a toast that was gone in seconds.
  it("says the link could not be loaded and lets them try again", async () => {
    getMyReferralInfo.mockRejectedValueOnce(new Error("offline"));
    getMyReferralInfo.mockResolvedValueOnce({ referralCode: "tbat", invited: 0, rewarded: 0, invites: [] });

    render(<MemoryRouter><Referral /></MemoryRouter>);
    expect(await screen.findByText(/referral.loadErrorToast/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "common.retry" }));

    await waitFor(() => expect(screen.queryByText(/referral.loadErrorToast/)).not.toBeInTheDocument());
    expect(await screen.findByText("tbat")).toBeInTheDocument();
  });

  it("keeps the Premium wording once billing is on", async () => {
    getMyReferralInfo.mockResolvedValue({ referralCode: "tbat", invited: 0, rewarded: 0, invites: [] });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    expect(await screen.findByText("referral.subtitle")).toBeInTheDocument();
  });

  it("says the rewards are paid when plans launch while billing is off", async () => {
    mockBillingEnabled = false;
    getMyReferralInfo.mockResolvedValue({ referralCode: "tbat", invited: 0, rewarded: 0, invites: [] });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    expect(await screen.findByText("referral.betaSubtitle")).toBeInTheDocument();
    expect(screen.queryByText("referral.subtitle")).not.toBeInTheDocument();
  });

  // Regression: during the beta nothing is paid, so the months earned always read 0, even with friends
  // who had already confirmed their email and shared a trip.
  it("counts the months waiting for the launch and marks whose month is earned while billing is off", async () => {
    mockBillingEnabled = false;
    getMyReferralInfo.mockResolvedValue({
      referralCode: "tbat", invited: 2, rewarded: 0, waiting: 1, monthsEarned: 0, monthsWaiting: 1, ownReward: null,
      invites: [
        { id: "i4", status: "waiting", referredUser: { username: "mar", avatarUrl: null } },
        { id: "i5", status: "pending", referredUser: { username: "teo", avatarUrl: null } },
      ],
    });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    expect(await screen.findByText("referral.statsWaiting")).toBeInTheDocument();
    expect(screen.queryByText("referral.statsRewarded")).not.toBeInTheDocument();
    expect(screen.getByText("referral.statsWaiting").previousSibling).toHaveTextContent("1");
    expect(screen.getByText("referral.inviteStatusWaiting")).toBeInTheDocument();
    expect(screen.getByText("referral.inviteStatusPending")).toBeInTheDocument();
  });

  // Regression: the month for joining with an invite was counted nowhere, and whoever had not
  // invited anyone yet saw no balance at all.
  it("counts the month for joining with an invite, before inviting anyone", async () => {
    mockBillingEnabled = true;
    getMyReferralInfo.mockResolvedValue({
      referralCode: "tbat", invited: 0, rewarded: 0, waiting: 0, monthsEarned: 1, monthsWaiting: 0, ownReward: "rewarded", invites: [],
    });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    expect(await screen.findByText("referral.statsRewarded")).toBeInTheDocument();
    expect(screen.getByText("referral.statsRewarded").previousSibling).toHaveTextContent("1");
    expect(screen.getByText("referral.ownRewardIncluded")).toBeInTheDocument();
  });

  it("shares the beta text while billing is off", async () => {
    mockBillingEnabled = false;
    getMyReferralInfo.mockResolvedValue({ referralCode: "tbat", invited: 0, rewarded: 0, invites: [] });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    await screen.findByText("tbat");
    const href = screen.getByRole("link", { name: /referral.shareByWhatsApp/ }).getAttribute("href");
    expect(href).toContain(encodeURIComponent("referral.betaShareText"));
  });

  // Regression: after a failed answer the page fell back to "billing off" and told people the
  // rewards wait for a launch that may already have happened, and shared that with their friends.
  it("keeps the Premium wording when the billing setting could not be loaded", async () => {
    mockAppConfig = { billingEnabled: false, failed: true };
    getMyReferralInfo.mockResolvedValue({ referralCode: "tbat", invited: 0, rewarded: 0, invites: [] });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    await screen.findByText("tbat");
    expect(screen.getByText("referral.subtitle")).toBeInTheDocument();
    const href = screen.getByRole("link", { name: /referral.shareByWhatsApp/ }).getAttribute("href");
    expect(href).toContain(encodeURIComponent("referral.shareText"));
  });

  it("does not let the link be shared until the billing setting is known", async () => {
    mockAppConfig = { loaded: false };
    getMyReferralInfo.mockResolvedValue({ referralCode: "tbat", invited: 0, rewarded: 0, invites: [] });

    render(<MemoryRouter><Referral /></MemoryRouter>);

    await screen.findByText("tbat");
    expect(screen.getByRole("button", { name: "referral.copyButton" })).toBeDisabled();
    expect(screen.queryByRole("link", { name: /referral.shareByWhatsApp/ })).not.toBeInTheDocument();
  });
});

describe("Referral page: the device's own share menu", () => {
  afterEach(() => { delete navigator.share; });

  it("is offered where there is one, and email where there is not", async () => {
    mockBillingEnabled = true;
    mockAppConfig = {};
    getMyReferralInfo.mockResolvedValue({ referralCode: "tbat", invited: 0, rewarded: 0, invites: [] });
    const { unmount } = render(<MemoryRouter><Referral /></MemoryRouter>);
    await screen.findByText("tbat");
    expect(screen.getByRole("link", { name: "referral.shareEmail" })).toBeInTheDocument();
    unmount();

    navigator.share = jest.fn(() => Promise.resolve());
    render(<MemoryRouter><Referral /></MemoryRouter>);
    await screen.findByText("tbat");
    fireEvent.click(screen.getByRole("button", { name: "referral.moreOptions" }));

    expect(navigator.share).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining("/register?ref=tbat") }));
  });
});
