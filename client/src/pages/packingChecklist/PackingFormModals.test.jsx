import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

import PackingItemFormModal from "./PackingItemFormModal";
import PackingListFormModal from "./PackingListFormModal";

const ITEM = { id: "i1", name: "Linterna", category: "tools", quantity: null };
const TRIPS = [{ id: "t1", title: "Asturias en furgo" }];

const clickOutside = () => fireEvent.click(document.querySelector(".packing-list-form__backdrop"));

const renderItem = () => {
  const onClose = jest.fn();
  render(<PackingItemFormModal item={ITEM} categoryLabel={(value) => value} onClose={onClose} onSubmit={jest.fn()} />);
  return onClose;
};

const renderNewList = () => {
  const onClose = jest.fn();
  render(
    <MemoryRouter>
      <PackingListFormModal title="new" submitLabel="create" withTemplates trips={TRIPS} onClose={onClose} onSubmit={jest.fn()} />
    </MemoryRouter>
  );
  return onClose;
};

describe("PackingItemFormModal: leaving", () => {
  it("closes at once when nothing was changed", () => {
    const onClose = renderItem();

    clickOutside();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // Regression: a touch outside threw away a rename or a quantity already changed.
  it("asks before throwing away a quantity already changed", () => {
    const onClose = renderItem();
    fireEvent.change(screen.getByLabelText("packingChecklist.quantity"), { target: { value: "3" } });

    clickOutside();

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText("editProfile.discardChanges")).toBeInTheDocument();
  });
});

describe("PackingListFormModal: leaving", () => {
  it("closes at once when nothing was chosen or typed", () => {
    const onClose = renderNewList();

    clickOutside();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("asks before throwing away a name typed for a new list", () => {
    const onClose = renderNewList();
    fireEvent.change(screen.getByLabelText("packingChecklist.listName"), { target: { value: "Fin de semana" } });

    clickOutside();

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText("editProfile.discardChanges")).toBeInTheDocument();
  });

  it("asks before throwing away a template already chosen", () => {
    const onClose = renderNewList();
    const radios = screen.getAllByRole("radio");
    fireEvent.click(radios.find((radio) => !radio.checked));

    clickOutside();

    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes at once, on renaming a list, when the name was left as it was", () => {
    const onClose = jest.fn();
    render(
      <MemoryRouter>
        <PackingListFormModal title="rename" submitLabel="save" initialName="Verano" onClose={onClose} onSubmit={jest.fn()} />
      </MemoryRouter>
    );

    clickOutside();

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
