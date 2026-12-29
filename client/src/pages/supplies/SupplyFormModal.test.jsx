import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, fallback) => (typeof fallback === "string" ? fallback : key) }) }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

import SupplyFormModal from "./SupplyFormModal";

const renderModal = () => {
  const onClose = jest.fn();
  render(
    <MemoryRouter>
      <SupplyFormModal title="supplies.addItem" saveLabel="common.save" listType="shopping" onClose={onClose} onSave={jest.fn()} />
    </MemoryRouter>
  );
  return onClose;
};

const clickOutside = () => fireEvent.click(document.querySelector(".sheet__backdrop"));

describe("SupplyFormModal: leaving", () => {
  it("closes at once, with a click outside, when nothing was written", () => {
    const onClose = renderModal();

    clickOutside();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // Regression: a touch outside the panel threw away an item half written.
  it("asks before throwing away a name already typed, and closes once they choose to discard", () => {
    const onClose = renderModal();
    fireEvent.change(document.getElementById("name"), { target: { value: "Garrafas de agua" } });

    clickOutside();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "common.discard" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps the form open, with what was written, when they choose to keep editing", () => {
    const onClose = renderModal();
    fireEvent.change(document.getElementById("name"), { target: { value: "Garrafas de agua" } });
    clickOutside();

    fireEvent.click(document.querySelector(".modal__btn-cancel"));

    expect(onClose).not.toHaveBeenCalled();
    expect(document.getElementById("name")).toHaveValue("Garrafas de agua");
  });
});

describe("SupplyFormModal: a name already in the supplies", () => {
  const WATER = { name: "Agua", unit: "liters", category: "food" };

  beforeEach(() => {
    render(
      <MemoryRouter>
        <SupplyFormModal title="supplies.addItem" saveLabel="common.save" listType="shopping" existingItems={[WATER]} onClose={jest.fn()} onSave={jest.fn()} />
      </MemoryRouter>
    );
    fireEvent.change(document.getElementById("name"), { target: { value: "agu" } });
  });

  // Regression: it only took a click, so it could not be chosen without a pointer.
  it("can be chosen with the keyboard", () => {
    fireEvent.keyDown(document.getElementById("name"), { key: "ArrowDown" });
    fireEvent.keyDown(document.getElementById("name"), { key: "Enter" });

    expect(document.getElementById("name")).toHaveValue("Agua");
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("can still be chosen with a click", () => {
    fireEvent.click(screen.getByRole("option", { name: /Agua/ }));

    expect(document.getElementById("name")).toHaveValue("Agua");
  });
});
