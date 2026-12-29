import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, vars) => (vars ? `${key}:${Object.values(vars).join("/")}` : key), i18n: { language: "en" } }) }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock("../../services/feedback", () => ({ getFeedback: jest.fn(), updateFeedbackStatus: jest.fn() }));
jest.mock("../../components/featureLoadState/FeatureLoadState", () => ({ onRetry }) => <button onClick={onRetry}>retry</button>);
jest.mock("../../components/LoadingButton", () => ({ children, onClick }) => <button onClick={onClick}>{children}</button>);

import toast from "react-hot-toast";
import { getFeedback, updateFeedbackStatus } from "../../services/feedback";
import InternalFeedback from "./InternalFeedback";

const feedback = (overrides = {}) => ({
  id: "f1", userId: "u1", username: "ana", kind: "bug", message: "The map does not load",
  page: "/explore", device: "desktop_web", status: "new", createdAt: "2026-12-01T10:00:00Z", ...overrides,
});

const renderPage = () => render(<MemoryRouter><InternalFeedback /></MemoryRouter>);

describe("InternalFeedback", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getFeedback.mockResolvedValue({ feedback: [feedback()], totalCount: 1 });
    updateFeedbackStatus.mockImplementation(async (id, status) => ({ feedback: feedback({ id, status }) }));
  });

  it("asks for the new messages first and shows what was said, by whom, where and on what", async () => {
    renderPage();

    expect(await screen.findByText("The map does not load")).toBeInTheDocument();
    expect(getFeedback).toHaveBeenCalledWith({ status: "new", limit: 20 });
    expect(screen.getByText(/admin\.feedbackBy:@ana/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "/explore" })).toHaveAttribute("href", "/explore");
    expect(screen.getByText(/admin\.signupDevices\.desktop_web/)).toBeInTheDocument();
  });

  it("takes a message off the new ones once it is marked done", async () => {
    renderPage();
    await screen.findByText("The map does not load");

    fireEvent.click(screen.getByRole("button", { name: "admin.feedbackMarkDone" }));

    await waitFor(() => expect(updateFeedbackStatus).toHaveBeenCalledWith("f1", "done"));
    await waitFor(() => expect(screen.queryByText("The map does not load")).not.toBeInTheDocument());
    expect(screen.getByText("admin.feedbackEmpty")).toBeInTheDocument();
  });

  it("keeps a message in the full list and shows its new status", async () => {
    renderPage();
    await screen.findByText("The map does not load");

    fireEvent.click(screen.getByRole("button", { name: "admin.feedbackFilterAll" }));
    await waitFor(() => expect(getFeedback).toHaveBeenLastCalledWith({ status: undefined, limit: 20 }));
    await screen.findByText("The map does not load");
    fireEvent.click(screen.getByRole("button", { name: "admin.feedbackMarkSeen" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "admin.feedbackReopen" })).toBeInTheDocument());
    expect(screen.getByText("The map does not load")).toBeInTheDocument();
  });

  it("shows the screen of the app as text, since only a web page can be opened", async () => {
    getFeedback.mockResolvedValue({ feedback: [feedback({ page: "Settings", device: "ios_app" })], totalCount: 1 });
    renderPage();

    expect(await screen.findByText(/Settings/)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  // Regression: any path starting with "/" was a link, and "//other.site" is a link out of the
  // site, so whoever sent the message chose where the team landed by clicking it.
  it.each([
    ["two slashes", "//evil.example/login"],
    ["a backslash", "/\\evil.example/login"],
    ["a tab the browser drops", "/\t/evil.example/login"],
  ])("shows a page with %s as text, never as a link out of the site", async (_case, page) => {
    getFeedback.mockResolvedValue({ feedback: [feedback({ page })], totalCount: 1 });
    renderPage();

    await screen.findByText("The map does not load");

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  // Regression: the answer for the filter left behind, arriving last, replaced the list of the one chosen.
  it("keeps the list of the filter chosen last when an earlier answer arrives late", async () => {
    let answerNew;
    getFeedback
      .mockReturnValueOnce(new Promise((resolve) => { answerNew = resolve; }))
      .mockResolvedValueOnce({ feedback: [feedback({ id: "f2", message: "Seen one", status: "seen" })], totalCount: 1 });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "admin.feedbackStatus.seen" }));
    expect(await screen.findByText("Seen one")).toBeInTheDocument();
    await act(async () => answerNew({ feedback: [feedback()], totalCount: 1 }));

    expect(screen.queryByText("The map does not load")).not.toBeInTheDocument();
    expect(screen.getByText("Seen one")).toBeInTheDocument();
  });

  it("drops a page of more messages that arrives after another filter was chosen", async () => {
    let answerMore;
    getFeedback
      .mockResolvedValueOnce({ feedback: [feedback()], totalCount: 2 })
      .mockReturnValueOnce(new Promise((resolve) => { answerMore = resolve; }))
      .mockResolvedValueOnce({ feedback: [feedback({ id: "f2", message: "Seen one", status: "seen" })], totalCount: 1 });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "common.loadMore" }));

    fireEvent.click(screen.getByRole("button", { name: "admin.feedbackStatus.seen" }));
    expect(await screen.findByText("Seen one")).toBeInTheDocument();
    await act(async () => answerMore({ feedback: [feedback({ id: "f3", message: "Older new one" })], totalCount: 2 }));

    expect(screen.queryByText("Older new one")).not.toBeInTheDocument();
  });

  // Regression: the change was applied by the filter it was made from, so a message marked done
  // in "New" and saved once "All" was already on screen vanished from "All" instead of showing done.
  it("shows the new status in the full list when it was chosen while the change was being saved", async () => {
    let answerUpdate;
    updateFeedbackStatus.mockReturnValueOnce(new Promise((resolve) => { answerUpdate = resolve; }));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "admin.feedbackMarkDone" }));

    fireEvent.click(screen.getByRole("button", { name: "admin.feedbackFilterAll" }));
    await waitFor(() => expect(getFeedback).toHaveBeenLastCalledWith({ status: undefined, limit: 20 }));
    await screen.findByText("The map does not load");
    await act(async () => answerUpdate({ feedback: feedback({ status: "done" }) }));

    expect(screen.getByText("The map does not load")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "admin.feedbackReopen" })).toBeInTheDocument();
  });

  it("offers to try again when the list cannot be loaded", async () => {
    getFeedback.mockRejectedValueOnce(new Error("down"));
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "retry" }));

    await waitFor(() => expect(getFeedback).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("The map does not load")).toBeInTheDocument();
  });

  // Regression: the English of a request that failed reached the screen.
  it("gives its own message, not the English of the request, when a change could not be saved", async () => {
    updateFeedbackStatus.mockRejectedValue(new Error("Failed to update the feedback"));
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "admin.feedbackMarkDone" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("admin.feedbackUpdateError"));
  });
});
