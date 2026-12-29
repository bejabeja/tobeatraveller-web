import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, vars) => (vars ? `${key}:${Object.values(vars).join("/")}` : key), i18n: { language: "en" } }) }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock("../../services/contentReports", () => ({ getReports: jest.fn(), decideReport: jest.fn(), reinstateReport: jest.fn() }));
jest.mock("../../components/featureLoadState/FeatureLoadState", () => ({ onRetry }) => <button onClick={onRetry}>retry</button>);
jest.mock("../../components/LoadingButton", () => ({ children, onClick }) => <button onClick={onClick}>{children}</button>);

import toast from "react-hot-toast";
import { decideReport, getReports, reinstateReport } from "../../services/contentReports";
import InternalReports from "./InternalReports";

const report = (overrides = {}) => ({
  id: "r1", status: "open", reason: "spam", targetType: "comment", targetId: "c1", targetExcerpt: "buy now!!",
  targetOwnerUsername: "bob", reporterUsername: "ana", details: null, createdAt: "2026-10-06T10:00:00Z", ...overrides,
});

// As parseError leaves it: the API's own words in apiMessage.
const refusedWith = (apiMessage) => Object.assign(new Error(apiMessage), { status: 409, apiMessage });

const renderPage = () => render(<MemoryRouter><InternalReports /></MemoryRouter>);

describe("InternalReports", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getReports.mockResolvedValue({ reports: [report()], totalCount: 1 });
    decideReport.mockResolvedValue(null);
    reinstateReport.mockResolvedValue(null);
  });

  it("asks for the open reports first and shows what was reported and by whom", async () => {
    renderPage();

    expect(await screen.findByText("buy now!!")).toBeInTheDocument();
    expect(getReports).toHaveBeenCalledWith({ status: "open", limit: 20 });
    expect(screen.getByText("admin.reportBy:@ana")).toBeInTheDocument();
  });

  it("removes the content with the note, tells the team and reloads the queue", async () => {
    renderPage();
    fireEvent.change(await screen.findByLabelText("admin.reportNoteLabel"), { target: { value: "it was spam" } });

    fireEvent.click(screen.getByRole("button", { name: "admin.reportRemove" }));

    await waitFor(() => expect(decideReport).toHaveBeenCalledWith("r1", { decision: "remove", note: "it was spam" }));
    expect(toast.success).toHaveBeenCalledWith("admin.reportDecided");
    await waitFor(() => expect(getReports).toHaveBeenCalledTimes(2));
  });

  it("offers no remove button for a profile, only the decision made elsewhere", async () => {
    getReports.mockResolvedValue({ reports: [report({ targetType: "user", targetId: "u2" })], totalCount: 1 });
    renderPage();

    expect(await screen.findByRole("button", { name: "admin.reportResolve" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "admin.reportRemove" })).not.toBeInTheDocument();
  });

  it("offers no decision on a report that is already decided", async () => {
    getReports.mockResolvedValue({ reports: [report({ status: "dismissed" })], totalCount: 1 });
    renderPage();

    await screen.findByText("buy now!!");

    expect(screen.queryByRole("button", { name: "admin.reportDismiss" })).not.toBeInTheDocument();
  });

  it("says when the decision could not be saved and keeps the report in the queue", async () => {
    decideReport.mockRejectedValue(refusedWith("validation.reportAlreadyDecided"));
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "admin.reportDismiss" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("validation.reportAlreadyDecided"));
    expect(getReports).toHaveBeenCalledTimes(1);
  });

  // Regression-in-waiting: a removal could not be taken back, so someone who was right to disagree had no way to get their content back.
  describe("taking back a removal", () => {
    it("offers to reinstate what was removed, and does with the note, telling the team and reloading", async () => {
      getReports.mockResolvedValue({ reports: [report({ status: "removed" })], totalCount: 1 });
      renderPage();
      fireEvent.change(await screen.findByLabelText("admin.reportNoteLabel"), { target: { value: "our mistake" } });

      fireEvent.click(screen.getByRole("button", { name: "admin.reportReinstate" }));

      await waitFor(() => expect(reinstateReport).toHaveBeenCalledWith("r1", { note: "our mistake" }));
      expect(toast.success).toHaveBeenCalledWith("admin.reportReinstated");
      await waitFor(() => expect(getReports).toHaveBeenCalledTimes(2));
      expect(decideReport).not.toHaveBeenCalled();
    });

    it("offers nothing to reinstate on a report that is open, dismissed or already reinstated", async () => {
      getReports.mockResolvedValue({
        reports: [report({ id: "r1", status: "dismissed" }), report({ id: "r2", status: "reinstated" })], totalCount: 2,
      });
      renderPage();

      await screen.findAllByText("buy now!!");

      expect(screen.queryByRole("button", { name: "admin.reportReinstate" })).not.toBeInTheDocument();
    });

    it("says it could not be done, and keeps the report as it was", async () => {
      getReports.mockResolvedValue({ reports: [report({ status: "removed" })], totalCount: 1 });
      reinstateReport.mockRejectedValue(refusedWith("validation.reportNotRemoved"));
      renderPage();

      fireEvent.click(await screen.findByRole("button", { name: "admin.reportReinstate" }));

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith("validation.reportNotRemoved"));
      expect(getReports).toHaveBeenCalledTimes(1);
    });
  });

  // Regression: the English of a request that failed reached the screen.
  it("gives its own message, not the English of the request, when the API said nothing", async () => {
    decideReport.mockRejectedValue(new Error("Failed to decide the report"));
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "admin.reportDismiss" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("admin.reportDecideError"));
  });

  // Regression: the answer for the filter left behind, arriving last, replaced the list of the one chosen.
  it("keeps the list of the filter chosen last when an earlier answer arrives late", async () => {
    let answerOpen;
    getReports
      .mockReturnValueOnce(new Promise((resolve) => { answerOpen = resolve; }))
      .mockResolvedValueOnce({ reports: [report({ id: "r2", targetExcerpt: "one of all" })], totalCount: 1 });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "admin.reportsFilterAll" }));
    expect(await screen.findByText("one of all")).toBeInTheDocument();
    await act(async () => answerOpen({ reports: [report()], totalCount: 1 }));

    expect(screen.getByText("one of all")).toBeInTheDocument();
    expect(screen.queryByText("buy now!!")).not.toBeInTheDocument();
  });

  it("reloads the filter on screen when it was changed while a decision was being saved", async () => {
    let answerDecision;
    decideReport.mockReturnValueOnce(new Promise((resolve) => { answerDecision = resolve; }));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "admin.reportDismiss" }));

    fireEvent.click(screen.getByRole("button", { name: "admin.reportsFilterAll" }));
    await waitFor(() => expect(getReports).toHaveBeenCalledTimes(2));
    await act(async () => answerDecision(null));

    await waitFor(() => expect(getReports).toHaveBeenCalledTimes(3));
    expect(getReports).toHaveBeenLastCalledWith({ status: undefined, limit: 20 });
  });
});
