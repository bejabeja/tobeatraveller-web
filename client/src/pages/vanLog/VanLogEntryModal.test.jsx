import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, fallback) => (typeof fallback === "string" ? fallback : key) }) }));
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
