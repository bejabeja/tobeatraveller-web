import { act, fireEvent, render, screen } from "@testing-library/react";
import { useForm } from "react-hook-form";

const mockSearch = jest.fn();
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("../../hooks/useGeocodeSearch", () => ({ useGeocodeSearch: () => ({ searchPOIs: mockSearch, searchPlaces: mockSearch }) }));
jest.mock("../../hooks/useCurrentLocation", () => ({ useCurrentLocation: () => ({ getLocationIfPermitted: async () => null }) }));

import AutocompleteObjectInput from "./AutocompleteObjectInput";
import AutocompletePlaceInput from "./AutocompletePlaceInput";

const PLACES = [{ name: "Sagres", label: "Sagres, Portugal" }, { name: "Sagrada", label: "Sagrada, Barcelona" }];

describe.each([["a stop", AutocompletePlaceInput], ["a destination", AutocompleteObjectInput]])("choosing %s with the keyboard", (_, Field) => {
  let written;
  const onDialogKey = jest.fn();
  const Form = () => {
    const { control, getValues } = useForm({ defaultValues: { place: { name: "" } } });
    written = () => getValues("place");
    return <div onKeyDown={onDialogKey}><Field name="place" label="Place" control={control} destination={{ name: "Portugal" }} /></div>;
  };

  beforeEach(async () => {
    jest.useFakeTimers();
    onDialogKey.mockClear();
    mockSearch.mockResolvedValue(PLACES);
    render(<Form />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "sagr" } });
    await act(async () => { await jest.advanceTimersByTimeAsync(700); });
  });
  afterEach(() => jest.useRealTimers());

  // Regression: the suggestions only took a click, so no place could be chosen without a pointer.
  it("takes the one marked with the arrows on Enter", () => {
    const field = screen.getByRole("combobox");
    fireEvent.keyDown(field, { key: "ArrowDown" });
    fireEvent.keyDown(field, { key: "ArrowDown" });
    expect(field).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "Sagrada, Barcelona", selected: true }).id);

    fireEvent.keyDown(field, { key: "Enter" });

    expect(written()).toEqual(PLACES[1]);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("closes only the suggestions on Escape, keeping what is written", () => {
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(written()).toEqual({ name: "sagr" });
    expect(onDialogKey).not.toHaveBeenCalled();
  });

  it("still takes the one clicked", () => {
    fireEvent.click(screen.getByRole("option", { name: "Sagres, Portugal" }));

    expect(written()).toEqual(PLACES[0]);
  });
});
