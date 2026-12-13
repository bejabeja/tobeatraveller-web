import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import VehicleTypePicker from "./VehicleTypePicker";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

describe("VehicleTypePicker: saving in Mi furgo", () => {
  it("saves the chosen vehicle in the profile when the link is pressed", async () => {
    const onSaveToProfile = jest.fn().mockResolvedValue(undefined);
    render(<VehicleTypePicker value="motorhome" onChange={jest.fn()} onSaveToProfile={onSaveToProfile} />);

    fireEvent.click(screen.getByRole("button", { name: "itineraryForm.saveVehicleToProfile" }));

    await waitFor(() => expect(onSaveToProfile).toHaveBeenCalledWith("motorhome"));
  });

  it("offers nothing to save when no vehicle is chosen", () => {
    render(<VehicleTypePicker value={null} onChange={jest.fn()} onSaveToProfile={jest.fn()} />);

    expect(screen.queryByRole("button", { name: "itineraryForm.saveVehicleToProfile" })).toBeNull();
  });

  it("offers nothing to save when the profile already has a vehicle", () => {
    render(<VehicleTypePicker value="motorhome" onChange={jest.fn()} />);

    expect(screen.queryByRole("button", { name: "itineraryForm.saveVehicleToProfile" })).toBeNull();
  });
});
