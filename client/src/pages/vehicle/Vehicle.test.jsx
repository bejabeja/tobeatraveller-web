import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, vars) => (vars && typeof vars === "object" ? `${key}(${Object.values(vars).join("/")})` : key),
    i18n: { language: "en", resolvedLanguage: "en" },
  }),
}));
jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("../../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "user-1" }) }));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: jest.fn() }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: Object.assign(jest.fn(), { error: jest.fn(), success: jest.fn() }) }));
jest.mock("../../services/vehicle", () => ({
  getVehicle: jest.fn(),
  saveVehicleProfile: jest.fn(),
  createMaintenanceReminder: jest.fn(),
  updateMaintenanceReminder: jest.fn(),
  completeMaintenanceReminder: jest.fn(),
  deleteMaintenanceReminder: jest.fn(),
}));

jest.mock("../../hooks/useWebPush", () => ({
  PUSH_STATUSES: { UNKNOWN: "unknown", UNSUPPORTED: "unsupported", NEEDS_INSTALL: "needs-install", BLOCKED: "blocked", OFF: "off", ON: "on" },
  useWebPush: jest.fn(),
}));

import toast from "react-hot-toast";
import {
  completeMaintenanceReminder, createMaintenanceReminder, deleteMaintenanceReminder, getVehicle, saveVehicleProfile, updateMaintenanceReminder,
} from "../../services/vehicle";
import { useWebPush } from "../../hooks/useWebPush";
import { cacheSet, vehicleCacheKey } from "../../utils/offlineCache";
import Vehicle from "./Vehicle";

const OIL = {
  id: "oil", kind: "oil", label: null, dueOn: null, dueKm: 150000, intervalMonths: 12, intervalKm: 15000,
  lastDoneOn: null, lastDoneKm: null, status: "soon", daysLeft: null, kmLeft: 500,
};
const ITV = {
  id: "itv", kind: "itv", label: null, dueOn: "2027-08-01", dueKm: null, intervalMonths: null, intervalKm: null,
  lastDoneOn: null, lastDoneKm: null, status: "ok", daysLeft: 232, kmLeft: null,
};
const VAN = { vehicle: { name: "La Furgo", make: "Fiat", model: "Ducato", year: 2019, fuelType: "diesel", odometerKm: 149000 }, currentKm: 149500, reminders: [OIL, ITV] };
const networkError = () => Object.assign(new Error("Failed to fetch"), { isNetworkError: true });

const openReminder = async (kind) => fireEvent.click(await screen.findByRole("button", { name: new RegExp(`^vehicle.kind.${kind}`) }));

const renderVehicle = () => render(<MemoryRouter><Vehicle /></MemoryRouter>);

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  useWebPush.mockReturnValue({ status: "unknown" });
});

it("shows the van and what it needs, most urgent first, with how much is left", async () => {
  getVehicle.mockResolvedValue(VAN);

  renderVehicle();

  expect(await screen.findByText("Fiat Ducato")).toBeInTheDocument();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.getByText("La Furgo · vehicle.currentKm(149,500)")).toBeInTheDocument();
  const rows = screen.getAllByRole("listitem");
  expect(within(rows[0]).getByText("vehicle.kind.oil")).toBeInTheDocument();
  expect(within(rows[0]).getByText("vehicle.dueKmLeft(150,000/500)")).toBeInTheDocument();
});

it("marks one as done and reads the van again, for its next due", async () => {
  getVehicle.mockResolvedValue(VAN);
  completeMaintenanceReminder.mockResolvedValue({});
  renderVehicle();

  await openReminder("oil");
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "vehicle.markDoneToday" })));

  expect(completeMaintenanceReminder).toHaveBeenCalledWith("oil");
  expect(toast.success).toHaveBeenCalledWith("vehicle.doneSaved");
  expect(getVehicle).toHaveBeenCalledTimes(2);
});

it("adds a reminder starting from what most vans need for that kind", async () => {
  getVehicle.mockResolvedValue({ vehicle: null, currentKm: null, reminders: [] });
  createMaintenanceReminder.mockResolvedValue({});
  renderVehicle();
  fireEvent.click(await screen.findByRole("button", { name: "vehicle.kind.oil" }));

  fireEvent.change(screen.getByLabelText("vehicle.dueKmLabel"), { target: { value: "150000" } });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "vehicle.saveReminder" })));

  expect(createMaintenanceReminder).toHaveBeenCalledWith({
    kind: "oil", label: null, dueOn: null, dueKm: 150000, intervalMonths: 12, intervalKm: 15000, notifyDaysBefore: 14, note: null,
  });
});

it("asks for a date or km before saving a reminder", async () => {
  getVehicle.mockResolvedValue({ vehicle: null, currentKm: null, reminders: [] });
  renderVehicle();
  fireEvent.click(await screen.findByRole("button", { name: "vehicle.kind.oil" }));

  fireEvent.click(screen.getByRole("button", { name: "vehicle.saveReminder" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("validation.maintenanceDueRequired");
  expect(createMaintenanceReminder).not.toHaveBeenCalled();
});

it("saves the van's details", async () => {
  getVehicle.mockResolvedValue({ vehicle: null, currentKm: null, reminders: [] });
  saveVehicleProfile.mockResolvedValue({});
  renderVehicle();
  fireEvent.click(await screen.findByRole("button", { name: /vehicle.addProfile/ }));

  fireEvent.change(screen.getByLabelText("vehicle.make"), { target: { value: "Fiat" } });
  fireEvent.change(screen.getByLabelText("vehicle.odometer"), { target: { value: "120000" } });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "common.save" })));

  expect(saveVehicleProfile).toHaveBeenCalledWith({ name: null, vehicleType: null, make: "Fiat", model: null, year: null, fuelType: null, odometerKm: 120000 });
});

it("shows the van of the last visit without a connection, and says changes need one", async () => {
  cacheSet(vehicleCacheKey("user-1"), VAN);
  getVehicle.mockRejectedValue(networkError());
  completeMaintenanceReminder.mockRejectedValue(networkError());
  renderVehicle();

  await openReminder("oil");
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "vehicle.markDoneToday" })));

  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("vehicle.needsConnection"));
  expect(screen.getByText("Fiat Ducato")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("vehicle.needsConnection");
});

it("asks before deleting a reminder, and deletes it only once confirmed", async () => {
  getVehicle.mockResolvedValue(VAN);
  deleteMaintenanceReminder.mockResolvedValue();
  renderVehicle();
  await openReminder("oil");
  fireEvent.click(screen.getByRole("button", { name: "vehicle.deleteReminder" }));
  expect(deleteMaintenanceReminder).not.toHaveBeenCalled();

  await act(async () => fireEvent.click(screen.getByRole("button", { name: "common.delete" })));

  expect(deleteMaintenanceReminder).toHaveBeenCalledWith("oil");
});

// Regression: with no odometer known, a reminder repeating only by km failed on "done" asking
// for km that there was nowhere to type.
it("asks for the van's km first when the next due depends on them and they are unknown", async () => {
  const tyres = { ...OIL, id: "tyres", kind: "tyres", dueKm: null, dueOn: "2027-01-01", intervalMonths: null, intervalKm: 40000, status: "ok" };
  getVehicle.mockResolvedValue({ vehicle: null, currentKm: null, reminders: [tyres] });
  renderVehicle();

  await openReminder("tyres");
  fireEvent.click(screen.getByRole("button", { name: "vehicle.markDoneToday" }));

  expect(completeMaintenanceReminder).not.toHaveBeenCalled();
  expect(toast).toHaveBeenCalledWith("validation.maintenanceDoneKmRequired");
  expect(screen.getByLabelText("vehicle.odometer")).toBeInTheDocument();
});

// Regression: repeating by months and km with no odometer known, "done" dropped the km part of
// the next due without a word.
it("asks for the van's km first too when the reminder repeats by months and km", async () => {
  getVehicle.mockResolvedValue({ vehicle: null, currentKm: null, reminders: [{ ...OIL, kmLeft: null }] });
  renderVehicle();

  await openReminder("oil");
  fireEvent.click(screen.getByRole("button", { name: "vehicle.markDoneToday" }));

  expect(completeMaintenanceReminder).not.toHaveBeenCalled();
  expect(screen.getByLabelText("vehicle.odometer")).toBeInTheDocument();
});

it("says which detail of the van is wrong instead of sending a year that cannot be", async () => {
  getVehicle.mockResolvedValue({ vehicle: null, currentKm: null, reminders: [] });
  renderVehicle();
  fireEvent.click(await screen.findByRole("button", { name: /vehicle.addProfile/ }));

  fireEvent.change(screen.getByLabelText("vehicle.year"), { target: { value: "219" } });
  fireEvent.click(screen.getByRole("button", { name: "common.save" }));

  expect(screen.getByRole("alert")).toHaveTextContent("validation.yearRange");
  expect(screen.getByLabelText("vehicle.year")).toHaveAttribute("aria-invalid", "true");
  expect(saveVehicleProfile).not.toHaveBeenCalled();
});

// Regression: -500 km said only "This value is not valid", without saying what was expected.
it("says the van's km cannot be negative", async () => {
  getVehicle.mockResolvedValue({ vehicle: null, currentKm: null, reminders: [] });
  renderVehicle();
  fireEvent.click(await screen.findByRole("button", { name: /vehicle.addProfile/ }));

  fireEvent.change(screen.getByLabelText("vehicle.odometer"), { target: { value: "-500" } });
  fireEvent.click(screen.getByRole("button", { name: "common.save" }));

  expect(screen.getByRole("alert")).toHaveTextContent("validation.odometerNotNegative");
  expect(saveVehicleProfile).not.toHaveBeenCalled();
});

it("says the km of a reminder are written without decimals", async () => {
  getVehicle.mockResolvedValue({ vehicle: null, currentKm: null, reminders: [] });
  renderVehicle();
  fireEvent.click(await screen.findByRole("button", { name: "vehicle.kind.oil" }));

  fireEvent.change(screen.getByLabelText("vehicle.dueKmLabel"), { target: { value: "150000.5" } });
  fireEvent.click(screen.getByRole("button", { name: "vehicle.saveReminder" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("validation.odometerWholeKm");
  expect(createMaintenanceReminder).not.toHaveBeenCalled();
});

it("says the km of a reminder cannot be negative", async () => {
  getVehicle.mockResolvedValue({ vehicle: null, currentKm: null, reminders: [] });
  renderVehicle();
  fireEvent.click(await screen.findByRole("button", { name: "vehicle.kind.oil" }));

  fireEvent.change(screen.getByLabelText("vehicle.dueKmLabel"), { target: { value: "-500" } });
  fireEvent.click(screen.getByRole("button", { name: "vehicle.saveReminder" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("validation.odometerNotNegative");
});

// Regression: while the van was loading, the page was blank under its title.
it("shows the shape of the van and its reminders while they load", async () => {
  getVehicle.mockReturnValue(new Promise(() => {}));
  renderVehicle();

  expect(await screen.findByRole("status", { name: "common.loading" })).toBeInTheDocument();
});

it("starts with the van's details when there are none, then with what to be reminded of", async () => {
  getVehicle.mockResolvedValue({ vehicle: null, currentKm: null, reminders: [] });
  renderVehicle();

  expect(await screen.findByRole("heading", { name: "vehicle.emptyTitle" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "vehicle.kind.insurance" }));

  expect(within(screen.getByRole("dialog")).getByRole("button", { name: "vehicle.kind.insurance" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByLabelText("vehicle.dueKmLabel")).not.toBeInTheDocument();
});

// What is written for one kind is saved with another too, so it cannot be hidden.
it("keeps the km in sight when they were written before choosing a kind that is due by date", async () => {
  getVehicle.mockResolvedValue({ vehicle: null, currentKm: null, reminders: [] });
  renderVehicle();
  fireEvent.click(await screen.findByRole("button", { name: "vehicle.kind.oil" }));
  fireEvent.change(screen.getByLabelText("vehicle.dueKmLabel"), { target: { value: "150000" } });

  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "vehicle.kind.itv" }));

  expect(screen.getByLabelText("vehicle.dueKmLabel")).toHaveValue("150000");
});

it("saves how long before to tell and the note, starting from what the reminder had", async () => {
  getVehicle.mockResolvedValue({ ...VAN, reminders: [{ ...ITV, notifyDaysBefore: 30, note: "Taller Paco" }] });
  updateMaintenanceReminder.mockResolvedValue({});
  renderVehicle();
  await openReminder("itv");
  expect(screen.getByRole("button", { name: "vehicle.notice30" })).toHaveAttribute("aria-pressed", "true");

  fireEvent.click(screen.getByRole("button", { name: "vehicle.notice7" }));
  fireEvent.change(screen.getByLabelText("vehicle.noteLabel"), { target: { value: "45 euros" } });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "common.saveChanges" })));

  expect(updateMaintenanceReminder).toHaveBeenCalledWith("itv", expect.objectContaining({ notifyDaysBefore: 7, note: "45 euros" }));
});

describe("offering pushes", () => {
  const WITHOUT_REMINDERS = { ...VAN, reminders: [] };

  const addInspection = async (vanBefore, push) => {
    useWebPush.mockReturnValue(push);
    getVehicle.mockResolvedValueOnce(vanBefore).mockResolvedValue({ ...VAN, reminders: [ITV] });
    createMaintenanceReminder.mockResolvedValue({});
    renderVehicle();
    const opener = vanBefore.reminders.length > 0 ? "vehicle.addReminder" : "vehicle.kind.itv";
    fireEvent.click(await screen.findByRole("button", { name: opener }));
    fireEvent.change(screen.getByLabelText("vehicle.dueOnLabel"), { target: { value: "2027-08-01" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "vehicle.saveReminder" })));
  };

  it("offers them right after the first reminder, and goes on to the list once on", async () => {
    const turnOn = jest.fn().mockResolvedValue("on");
    await addInspection(WITHOUT_REMINDERS, { status: "off", turnOn });
    expect(screen.getByText("webPush.askInspection")).toBeInTheDocument();

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "webPush.turnOn" })));

    expect(toast.success).toHaveBeenCalledWith("webPush.turnedOn");
    expect(screen.getByRole("heading", { name: "vehicle.remindersTitle" })).toBeInTheDocument();
  });

  it("keeps the offer when the browser's question is closed without an answer", async () => {
    await addInspection(WITHOUT_REMINDERS, { status: "off", turnOn: jest.fn().mockResolvedValue("off") });

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "webPush.turnOn" })));

    expect(screen.getByText("webPush.askInspection")).toBeInTheDocument();
  });

  it("goes on to the list with a no", async () => {
    await addInspection(WITHOUT_REMINDERS, { status: "off" });

    fireEvent.click(screen.getByRole("button", { name: "webPush.notNow" }));

    expect(screen.getByRole("heading", { name: "vehicle.remindersTitle" })).toBeInTheDocument();
  });

  it("offers putting the site on the home screen where they need it", async () => {
    await addInspection(WITHOUT_REMINDERS, { status: "needs-install" });

    expect(screen.getByRole("button", { name: "webPush.install" })).toBeInTheDocument();
  });

  it.each([
    ["with other reminders already", VAN, "off"],
    ["when they are on", WITHOUT_REMINDERS, "on"],
    ["when they are blocked", WITHOUT_REMINDERS, "blocked"],
  ])("does not ask %s", async (_case, vanBefore, status) => {
    await addInspection(vanBefore, { status });

    expect(createMaintenanceReminder).toHaveBeenCalled();
    expect(screen.queryByText("webPush.askInspection")).not.toBeInTheDocument();
  });
});
