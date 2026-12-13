import { act, renderHook, waitFor } from "@testing-library/react";

jest.mock("react-redux", () => ({ useSelector: () => ({ id: "me-1" }) }));
jest.mock("../services/vehicle", () => ({ getVehicle: jest.fn(), saveVehicleProfile: jest.fn() }));

import { getVehicle, saveVehicleProfile } from "../services/vehicle";
import { useProfileVehicle } from "./useProfileVehicle";

const VAN = { name: "La Furgo", make: "Fiat", model: "Ducato", year: 2019, fuelType: "diesel", odometerKm: 120000 };
const settle = () => act(async () => {});

describe("useProfileVehicle", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  it("starts from the kind of van on the profile and offers nothing to save", async () => {
    getVehicle.mockResolvedValue({ vehicle: { ...VAN, vehicleType: "motorhome" } });

    const { result } = renderHook(() => useProfileVehicle());

    await waitFor(() => expect(result.current.vehicleType).toBe("motorhome"));
    expect(result.current.canSaveToProfile).toBe(false);
  });

  it("offers to save the kind when the profile has none", async () => {
    getVehicle.mockResolvedValue({ vehicle: { ...VAN, vehicleType: null } });

    const { result } = renderHook(() => useProfileVehicle());

    await waitFor(() => expect(result.current.canSaveToProfile).toBe(true));
  });

  // The profile could not be read: saving would send empty details over the person's van.
  it("offers nothing to save when the profile could not be read", async () => {
    getVehicle.mockRejectedValue(new Error("Server error"));

    const { result } = renderHook(() => useProfileVehicle());
    await settle();

    expect(result.current.canSaveToProfile).toBe(false);
  });

  it("saves the kind keeping the rest of the van, and stops offering it", async () => {
    getVehicle.mockResolvedValue({ vehicle: { ...VAN, vehicleType: null } });
    saveVehicleProfile.mockImplementation(async (profile) => profile);
    const { result } = renderHook(() => useProfileVehicle());
    await waitFor(() => expect(result.current.canSaveToProfile).toBe(true));

    await act(() => result.current.saveToProfile("converted_van"));

    expect(saveVehicleProfile).toHaveBeenCalledWith({ ...VAN, vehicleType: "converted_van" });
    expect(result.current.canSaveToProfile).toBe(false);
  });
});
