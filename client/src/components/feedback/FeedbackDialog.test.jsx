import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock("../../services/feedback", () => ({ sendFeedback: jest.fn() }));
jest.mock("../modal/Modal", () => ({ isOpen, children, onConfirm, confirmDisabled, confirmText }) => (isOpen ? (
  <form onSubmit={(event) => { event.preventDefault(); if (!confirmDisabled) onConfirm(); }}>
    {children}
    <button type="submit" disabled={confirmDisabled}>{confirmText}</button>
  </form>
) : null));

import toast from "react-hot-toast";
import { sendFeedback } from "../../services/feedback";
import FeedbackDialog from "./FeedbackDialog";

const renderDialog = ({ onClose = jest.fn(), path = "/explore" } = {}) => render(
  <MemoryRouter initialEntries={[path]}>
    <FeedbackDialog isOpen onClose={onClose} />
  </MemoryRouter>,
);

const write = (text) => fireEvent.change(screen.getByPlaceholderText("feedback.messagePlaceholder"), { target: { value: text } });

describe("FeedbackDialog", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    sendFeedback.mockResolvedValue({});
  });

  it("offers four kinds, \"something else\" included", () => {
    renderDialog();

    ["bug", "wish", "dislike", "other"].forEach((kind) => expect(screen.getByLabelText(`feedback.kind.${kind}`)).toBeInTheDocument());
  });

  it("cannot be sent until a kind is chosen", () => {
    renderDialog();
    write("The map does not load");

    expect(screen.getByRole("button", { name: "feedback.submit" })).toBeDisabled();
  });

  it("cannot be sent with only a letter or two, and says why", () => {
    renderDialog();
    fireEvent.click(screen.getByLabelText("feedback.kind.bug"));
    write(" a ");

    expect(screen.getByRole("button", { name: "feedback.submit" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("validation.feedbackTooShort");
  });

  it("sends the kind, the message and the page without its query, thanks the person and closes", async () => {
    const onClose = jest.fn();
    renderDialog({ onClose, path: "/explore?q=lisboa" });

    fireEvent.click(screen.getByLabelText("feedback.kind.wish"));
    write("Offline maps");
    fireEvent.click(screen.getByRole("button", { name: "feedback.submit" }));

    await waitFor(() => expect(sendFeedback).toHaveBeenCalledWith({ kind: "wish", message: "Offline maps", page: "/explore" }));
    expect(toast.success).toHaveBeenCalledWith("feedback.sent");
    expect(onClose).toHaveBeenCalled();
  });

  it("stays open with what was written when it cannot be sent", async () => {
    const onClose = jest.fn();
    sendFeedback.mockRejectedValue(new Error("Network down"));
    renderDialog({ onClose });

    fireEvent.click(screen.getByLabelText("feedback.kind.dislike"));
    write("The colours are too pale");
    fireEvent.click(screen.getByRole("button", { name: "feedback.submit" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByPlaceholderText("feedback.messagePlaceholder")).toHaveValue("The colours are too pale");
  });
});
