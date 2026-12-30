import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("../../components/form/UseCurrentLocationButton", () => () => null);

import StepEditSheet from "./StepEditSheet";

const MOMENT = { _key: "m1", name: "Mirador", description: "", category: "nature", personalNote: "", lat: 0, lon: 0 };

const renderSheet = (over = {}) => {
  const form = {
    editingKey: "m1", locQuery: "", locResults: [], locSearching: false, locating: false,
    closeEdit: jest.fn(), saveEdit: jest.fn(), removeStep: jest.fn(), selectLoc: jest.fn(), handleLocInput: jest.fn(), ...over,
  };
  const Editing = () => {
    const [editDraft, setEditDraft] = useState(MOMENT);
    return <StepEditSheet form={{ ...form, editDraft, setEditDraft }} />;
  };
  render(<Editing />);
  return form;
};

// Regression: the places found were plain rows, out of reach without a mouse.
it("offers the places found as buttons", () => {
  const place = { name: "Llanes", label: "Llanes, Asturias" };
  const form = renderSheet({ locResults: [place] });

  fireEvent.click(screen.getByRole("button", { name: /Llanes/ }));

  expect(form.selectLoc).toHaveBeenCalledWith(place);
});

it("leaves without saving with Cancel, and removes the moment from its end", () => {
  const form = renderSheet();

  fireEvent.click(screen.getByRole("button", { name: "common.cancel" }));
  expect(form.closeEdit).toHaveBeenCalled();
  expect(form.saveEdit).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "createExperience.remove" }));
  expect(form.removeStep).toHaveBeenCalledWith("m1");
});
