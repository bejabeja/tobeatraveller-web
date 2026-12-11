import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, fallback) => (typeof fallback === "string" ? fallback : key), i18n: { language: "es" } }) }));
jest.mock("react-redux", () => ({ useSelector: () => [] }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock("../../services/vanLogs", () => ({
  createVanLogEntry: jest.fn(), updateVanLogEntry: jest.fn(), uploadVanLogReceiptPhoto: jest.fn(), removeVanLogReceiptPhoto: jest.fn(),
}));
jest.mock("./CurrencyField", () => () => null);
jest.mock("./ReceiptPhotoInput", () => () => null);
jest.mock("../../components/form/AutocompleteObjectInput", () => () => null);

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
