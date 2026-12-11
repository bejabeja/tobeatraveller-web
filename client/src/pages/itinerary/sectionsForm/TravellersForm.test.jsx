import { fireEvent, render, screen } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createItinerarySchema } from "@tobeatraveller/shared";
import TravellersForm from "./TravellersForm";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

const VALID_TRIP = {
  imageUrl: "", title: "Ruta por Asturias", description: "", startDate: "2026-12-20", endDate: "2026-12-22",
  destination: { name: "Asturias", label: "Asturias", coordinates: { lat: 43.3, lon: -5.8 } },
  places: [], budget: "", currency: "", numberOfTravellers: "1", category: "adventure", isPublic: false, byVan: true,
};

const Form = ({ onValid, onInvalid }) => {
  const { control, handleSubmit } = useForm({ resolver: zodResolver(createItinerarySchema), defaultValues: VALID_TRIP });
  return (
    <form onSubmit={handleSubmit(onValid, onInvalid)}>
      <TravellersForm control={control} />
      <button type="submit">save</button>
    </form>
  );
};

// Regression: the counter kept a number where the form expects text, so a trip for two or more
// people could not be saved ("This value isn't valid").
it("lets a trip for more than one person be saved", async () => {
  const onValid = jest.fn();
  const onInvalid = jest.fn();
  render(<Form onValid={onValid} onInvalid={onInvalid} />);

  fireEvent.click(screen.getByRole("button", { name: "itineraryForm.travellers +" }));
  fireEvent.click(screen.getByRole("button", { name: "save" }));

  await screen.findByText("2");
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(onInvalid).not.toHaveBeenCalled();
  expect(onValid.mock.calls[0][0].numberOfTravellers).toBe(2);
});
