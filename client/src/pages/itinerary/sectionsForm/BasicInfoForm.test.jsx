import { act, fireEvent, render, screen } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createItinerarySchema } from "@tobeatraveller/shared";
import BasicInfoForm from "./BasicInfoForm";
import BudgetForm from "./BudgetForm";
import DatesForm from "./DatesForm";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
jest.mock("../../../components/form/AutocompleteObjectInput", () => () => null);

const VALID_TRIP = {
  imageUrl: "", title: "Ruta por Asturias", description: "", startDate: "2026-12-20", endDate: "2026-12-22",
  destination: { name: "Asturias", label: "Asturias", coordinates: { lat: 43.3, lon: -5.8 } },
  places: [], budget: "", currency: "", numberOfTravellers: "1", category: null, isPublic: false, vehicleType: null,
};

const Form = ({ onValid, children }) => {
  const form = useForm({ resolver: zodResolver(createItinerarySchema), defaultValues: VALID_TRIP });
  return (
    <form onSubmit={form.handleSubmit(onValid)}>
      {children(form)}
      <button type="submit">save</button>
    </form>
  );
};

const save = async () => { await act(async () => fireEvent.click(screen.getByRole("button", { name: "save" }))); };

describe("BasicInfoForm", () => {
  it("no longer offers road trip, which only repeated that the trip is by van", () => {
    render(<Form>{({ control }) => <BasicInfoForm control={control} errors={{}} />}</Form>);

    expect(screen.queryByText("tripCategories.roadtrip")).not.toBeInTheDocument();
    expect(screen.getByText("tripCategories.romantic")).toBeInTheDocument();
  });

  it("saves a trip with no category, and lets a chosen one be taken back", async () => {
    const onValid = jest.fn();
    render(<Form onValid={onValid}>{({ control }) => <BasicInfoForm control={control} errors={{}} />}</Form>);

    fireEvent.click(screen.getByRole("button", { name: /tripCategories.party/ }));
    fireEvent.click(screen.getByRole("button", { name: /tripCategories.party/ }));
    await save();

    expect(onValid.mock.calls[0][0].category).toBeNull();
  });

  it("saves the kind of van chosen", async () => {
    const onValid = jest.fn();
    render(<Form onValid={onValid}>{({ control }) => <BasicInfoForm control={control} errors={{}} />}</Form>);

    fireEvent.click(screen.getByRole("button", { name: /vehicle.types.converted_van/ }));
    await save();

    expect(onValid.mock.calls[0][0].vehicleType).toBe("converted_van");
  });
});

describe("BudgetForm", () => {
  it("prices a budget by where the nights are spent, for the trip's days", async () => {
    const onValid = jest.fn();
    render(<Form onValid={onValid}>{({ control, setValue }) => <BudgetForm control={control} errors={{}} setValue={setValue} tripDays={10} />}</Form>);

    expect(screen.queryByText("itineraryForm.luxuryPreset")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "itineraryForm.motorhomeAreasPreset" }));
    await save();

    expect(onValid.mock.calls[0][0].budget).toBe(600);
  });
});

describe("DatesForm", () => {
  it("offers trips of months, as life in a van runs to", async () => {
    const onValid = jest.fn();
    render(<Form onValid={onValid}>{({ control, watch, setValue }) => <DatesForm control={control} errors={{}} watch={watch} setValue={setValue} />}</Form>);

    fireEvent.click(screen.getByRole("button", { name: "itineraryForm.threeMonths" }));
    await save();

    expect(onValid.mock.calls[0][0].endDate).toBe("2027-03-19");
  });
});

describe("DatesForm", () => {
  const renderDates = (lastDayWithStops) => render(
    <Form>{({ control, watch, setValue }) => <DatesForm control={control} errors={{}} watch={watch} setValue={setValue} lastDayWithStops={lastDayWithStops} />}</Form>
  );

  it("offers to lengthen a trip shorter than its route", () => {
    renderDates(5);

    fireEvent.click(screen.getByRole("button", { name: "itineraryForm.extendTrip" }));

    expect(screen.getByDisplayValue("2026-12-24")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "itineraryForm.extendTrip" })).not.toBeInTheDocument();
  });

  it("says nothing when the route fits in the dates", () => {
    renderDates(3);

    expect(screen.queryByRole("button", { name: "itineraryForm.extendTrip" })).not.toBeInTheDocument();
  });
});
