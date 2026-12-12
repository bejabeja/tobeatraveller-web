import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, fallback) => (typeof fallback === "string" ? fallback : key), i18n: { language: "es" } }) }));
jest.mock("react-redux", () => ({ useSelector: () => [] }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock("../../services/vanLogs", () => ({ uploadVanLogReceiptPhoto: jest.fn(), removeVanLogReceiptPhoto: jest.fn() }));
jest.mock("../../offline/outbox", () => ({ newEntityId: () => "new-entry-id", runOrQueue: jest.fn() }));
jest.mock("./CurrencyField", () => () => null);
jest.mock("./ReceiptPhotoInput", () => () => null);
jest.mock("../../components/form/AutocompleteObjectInput", () => () => null);

import toast from "react-hot-toast";
import { CHANGE_KINDS, COLLECTIONS } from "@tobeatraveller/shared";
import { runOrQueue } from "../../offline/outbox";
import VanLogEntryModal from "./VanLogEntryModal";

const renderModal = () => {
  const onClose = jest.fn();
  render(<MemoryRouter><VanLogEntryModal onClose={onClose} onSaved={jest.fn()} /></MemoryRouter>);
  return onClose;
};

const clickOutside = () => fireEvent.click(document.querySelector(".van-log-form__backdrop"));

describe("VanLogEntryModal: leaving", () => {
  it("closes at once, with a click outside, when nothing was written", () => {
    const onClose = renderModal();

    clickOutside();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // Regression: on the road, a touch outside the panel threw away an expense half written.
  it("asks before throwing away an amount already typed, instead of closing", () => {
    const onClose = renderModal();
    fireEvent.change(document.getElementById("van-log-entry-amount"), { target: { value: "42" } });

    clickOutside();

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText("editProfile.discardChanges")).toBeInTheDocument();
  });

  it("counts a category picked as something written", () => {
    const onClose = renderModal();
    fireEvent.click(screen.getAllByRole("button", { pressed: false })[0]);

    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText("editProfile.discardChanges")).toBeInTheDocument();
  });

  it("closes once they choose to discard", () => {
    const onClose = renderModal();
    fireEvent.change(document.getElementById("van-log-entry-amount"), { target: { value: "42" } });
    clickOutside();

    fireEvent.click(screen.getByRole("button", { name: "common.discard" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

// Regression: a negative amount was refused by the API with nothing shown next to the field,
// and the browser's own check stopped the form first, so the message never showed either.
it("says an amount cannot be negative, next to the amount", async () => {
  renderModal();
  const amount = document.getElementById("van-log-entry-amount");
  fireEvent.change(amount, { target: { value: "-5" } });
  expect(amount.closest("form")).toHaveAttribute("novalidate");

  fireEvent.submit(amount.closest("form"));

  expect(await screen.findByText("validation.amountNotNegative")).toBeInTheDocument();
  await waitFor(() => expect(amount).toHaveAttribute("aria-invalid", "true"));
});

describe("VanLogEntryModal: saving without a connection", () => {
  const fillAndSave = () => {
    const onSaved = jest.fn();
    render(<MemoryRouter><VanLogEntryModal onClose={jest.fn()} onSaved={onSaved} /></MemoryRouter>);
    fireEvent.click(screen.getAllByRole("button", { pressed: false })[0]);
    const amount = document.getElementById("van-log-entry-amount");
    fireEvent.change(amount, { target: { value: "12" } });
    fireEvent.submit(amount.closest("form"));
    return onSaved;
  };

  beforeEach(() => jest.clearAllMocks());

  it("keeps a new expense with its own id, so it can be sent later without being created twice", async () => {
    runOrQueue.mockResolvedValue({ queued: true });

    const onSaved = fillAndSave();

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(runOrQueue).toHaveBeenCalledWith(expect.objectContaining({
      collection: COLLECTIONS.VAN_LOG,
      kind: CHANGE_KINDS.CREATE,
      entityId: "new-entry-id",
      payload: expect.objectContaining({ id: "new-entry-id", amount: 12 }),
    }));
  });

  it("says the expense was saved offline when it waits to be sent", async () => {
    runOrQueue.mockResolvedValue({ queued: true });

    const onSaved = fillAndSave();

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith("offline.savedOffline");
  });

  it("says the expense was saved when it reached the server", async () => {
    runOrQueue.mockResolvedValue({ queued: false, result: { id: "new-entry-id" } });

    const onSaved = fillAndSave();

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith("vanLog.created");
  });
});
