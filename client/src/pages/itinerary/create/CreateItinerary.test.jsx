import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ITINERARY_DRAFT_KINDS, itineraryDraftKey, serializeItineraryDraft } from "@tobeatraveller/shared";

let mockAuthUser = { id: "user-1" };

jest.mock("react-redux", () => ({
  useSelector: (selector) => selector(),
  useDispatch: () => jest.fn(),
}));
jest.mock("../../../store/auth/authSelectors", () => ({ selectAuthUser: () => mockAuthUser }));
let mockMe = { id: "user-1" };
jest.mock("../../../store/user/userInfoSelectors", () => ({ selectMe: () => mockMe }));
let mockBillingOn = false;
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("@tobeatraveller/shared"),
  selectBillingConfirmedOn: () => mockBillingOn,
}));
jest.mock("../../../store/user/userInfoActions", () => ({ setUserInfo: jest.fn(), setUserInfoItineraries: jest.fn() }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, vars) => (vars ? `${key}:${JSON.stringify(vars)}` : key),
    i18n: { resolvedLanguage: "en" },
  }),
}));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: Object.assign(jest.fn(), { error: jest.fn(), success: jest.fn(), promise: jest.fn() }) }));
jest.mock("../../../services/itinerary", () => ({ createItinerary: jest.fn() }));
let mockProfileVehicleType = null;
let mockCanSaveToProfile = false;
const mockSaveToProfile = jest.fn();
jest.mock("../../../hooks/useProfileVehicle", () => ({
  useProfileVehicle: () => ({ vehicleType: mockProfileVehicleType, canSaveToProfile: mockCanSaveToProfile, saveToProfile: mockSaveToProfile }),
}));
jest.mock("../../../utils/analytics", () => ({ trackEvent: jest.fn() }));

// The sections are other tests' business: only what the page does with them is needed here.
jest.mock("./TripBasicsForm", () => {
  const React = require("react");
  const { useController } = require("react-hook-form");
  return {
    __esModule: true,
    default: function MockTripBasicsForm({ control, errors, onSaveVehicleToProfile }) {
      const { field } = useController({ control, name: "destination" });
      const { field: vehicleType } = useController({ control, name: "vehicleType" });
      const { field: endDate } = useController({ control, name: "endDate" });
      const { field: budget } = useController({ control, name: "budget" });
      return React.createElement(React.Fragment, null,
        React.createElement("input", {
          "aria-label": "destination", ref: field.ref, value: field.value.name,
          onChange: (event) => field.onChange({ name: event.target.value, label: event.target.value, coordinates: { lat: 1, lon: 1 } }),
        }),
        React.createElement("input", { "aria-label": "end date", ...endDate }),
        React.createElement("input", { "aria-label": "budget", ...budget }),
        errors.budget && React.createElement("p", null, "budget error"),
        onSaveVehicleToProfile && React.createElement("button", { type: "button", onClick: () => onSaveVehicleToProfile(vehicleType.value) }, "save to profile"),
        React.createElement("button", { type: "button", onClick: () => vehicleType.onChange(null) }, "no vehicle"),
        React.createElement("button", { type: "button", onClick: () => vehicleType.onChange("camper_van") }, "camper van"),
      );
    },
  };
});
jest.mock("../../../components/itineraries/map/Map", () => ({ places }) => <div data-testid="map">{places.map(({ name }) => name).join(",")}</div>);
jest.mock("../sectionsForm/PlacesForm", () => ({
  __esModule: true,
  default: ({ onEstimatedBudget, days, openPlaceIndex }) => (
    <>
      <button type="button" onClick={() => onEstimatedBudget(640)}>AI estimate</button>
      <p>days:{days.join(",")}</p>
      <p>open place:{String(openPlaceIndex)}</p>
    </>
  ),
}));
jest.mock("../../../services/itineraries", () => ({ GENERATE_TIMEOUT_MESSAGE: "timeout", generateSmartItinerary: jest.fn() }));
const mockAsturias = { name: "Asturias", label: "Asturias, España", coordinates: { lat: 43.36, lon: -5.85 } };
jest.mock("../../../components/form/AutocompleteObjectInput", () => {
  const { useController } = jest.requireActual("react-hook-form");
  return {
    __esModule: true,
    default: function MockDestination({ name, control }) {
      const { field } = useController({ name, control });
      return <button type="button" ref={field.ref} onClick={() => field.onChange(mockAsturias)}>pick destination</button>;
    },
  };
});

import toast from "react-hot-toast";
import { createItinerary } from "../../../services/itinerary";
import { generateSmartItinerary } from "../../../services/itineraries";
import CreateItinerary from "./CreateItinerary";

const SAVED_AT = new Date("2026-09-20T10:00:00Z");
const SAVE_PAUSE_MS = 700;

const PORTUGAL = { name: "Portugal", label: "Portugal", coordinates: { lat: 39.5, lon: -8 } };
const storeDraft = (userId, { destination = PORTUGAL, step = 0, vehicleType, budget, currency } = {}) => localStorage.setItem(
  itineraryDraftKey(userId),
  serializeItineraryDraft({ values: { title: "Portugal in 2 days", destination, places: [], vehicleType, budget, currency }, days: [1, 2], step, pace: "relaxed" }, SAVED_AT),
);
const storedDraftOf = (userId) => JSON.parse(localStorage.getItem(itineraryDraftKey(userId)));

// Straight on the form, past the choice of how to make the trip.
const BY_HAND = { pathname: "/create-itinerary", state: { withAI: false } };
const renderPage = (entry = BY_HAND) => render(<MemoryRouter initialEntries={[entry]}><CreateItinerary /></MemoryRouter>);
const rerenderPage = (rerender) => rerender(<MemoryRouter initialEntries={[BY_HAND]}><CreateItinerary /></MemoryRouter>);

describe("CreateItinerary draft", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockAuthUser = { id: "user-1" };
  });
  afterEach(() => jest.useRealTimers());

  it("opens straight on the form when there is nothing unfinished", () => {
    renderPage();

    expect(screen.getByLabelText("destination")).toBeInTheDocument();
    expect(screen.queryByText("createItinerary.draftTitle")).not.toBeInTheDocument();
  });

  it("offers to continue an unfinished trip, saying which one and when, instead of showing an empty form", () => {
    storeDraft("user-1");
    renderPage();

    expect(screen.getByText("createItinerary.draftTitle")).toBeInTheDocument();
    expect(screen.getByText(/Portugal/)).toBeInTheDocument();
    expect(screen.getByText(/Sep 20, 2026/)).toBeInTheDocument();
    expect(screen.queryByLabelText("destination")).not.toBeInTheDocument();
  });

  it("brings back what was written when the person continues", () => {
    storeDraft("user-1");
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    expect(screen.getByLabelText("destination")).toHaveValue("Portugal");
    expect(screen.queryByText("createItinerary.draftTitle")).not.toBeInTheDocument();
  });

  it("brings back what was written without asking again when the person comes from the link to pick it up", () => {
    storeDraft("user-1");

    render(<MemoryRouter initialEntries={[{ pathname: "/create-itinerary", state: { resumeDraft: true } }]}><CreateItinerary /></MemoryRouter>);

    expect(screen.getByLabelText("destination")).toHaveValue("Portugal");
    expect(screen.queryByText("createItinerary.draftTitle")).not.toBeInTheDocument();
  });

  it("starts from nothing, and forgets the draft, when the person starts a new one", () => {
    storeDraft("user-1");
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftDiscard" }));

    expect(screen.getByLabelText("destination")).toHaveValue("");
    expect(localStorage.getItem(itineraryDraftKey("user-1"))).toBeNull();
  });

  it("does not offer the unfinished trip of another account", () => {
    storeDraft("user-2");
    renderPage();

    expect(screen.getByLabelText("destination")).toBeInTheDocument();
    expect(screen.queryByText("createItinerary.draftTitle")).not.toBeInTheDocument();
  });

  it("saves what is being written after a short pause, so closing the tab loses almost nothing", () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("destination"), { target: { value: "Galicia" } });
    expect(storedDraftOf("user-1")).toBeNull();
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(storedDraftOf("user-1").values.destination.name).toBe("Galicia");
  });

  // A new trip used to start as "adventure", then as "road trip", which only repeated "by van":
  // nothing is picked for the person now.
  it("starts a new trip with no category picked for the person", () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("destination"), { target: { value: "Galicia" } });
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(storedDraftOf("user-1").values.category).toBeNull();
  });

  // Regression-in-waiting: a new trip had no vehicle unless the profile had one, so it missed the van filter.
  it("starts a new trip as done in a van when the profile has no vehicle", () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("destination"), { target: { value: "Galicia" } });
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(storedDraftOf("user-1").values.vehicleType).toBe("camper_van");
  });

  it("starts a new trip with the kind of van on the profile", () => {
    mockProfileVehicleType = "motorhome";
    renderPage();

    fireEvent.change(screen.getByLabelText("destination"), { target: { value: "Galicia" } });
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(storedDraftOf("user-1").values.vehicleType).toBe("motorhome");
    mockProfileVehicleType = null;
  });

  // Regression: picking again the van the form started with left it looking untouched, so a profile
  // arriving later replaced the person's choice.
  it("keeps the van the person picked again over the profile's that arrives later", () => {
    const { rerender } = renderPage();
    fireEvent.change(screen.getByLabelText("destination"), { target: { value: "Galicia" } });
    fireEvent.click(screen.getByRole("button", { name: "no vehicle" }));
    fireEvent.click(screen.getByRole("button", { name: "camper van" }));

    mockProfileVehicleType = "motorhome";
    rerenderPage(rerender);
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(storedDraftOf("user-1").values.vehicleType).toBe("camper_van");
    mockProfileVehicleType = null;
  });

  it("saves nothing for a form nobody touched", () => {
    renderPage();

    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(localStorage.getItem(itineraryDraftKey("user-1"))).toBeNull();
  });

  // Regression-in-waiting: the empty form must not overwrite the trip waiting to be continued.
  it("keeps the unfinished trip untouched while the person decides", () => {
    storeDraft("user-1");
    renderPage();

    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS * 3); });

    expect(storedDraftOf("user-1").values.destination.name).toBe("Portugal");
  });

  it("starts with the budget and the nights of the cost calculator", () => {
    renderPage({ pathname: "/create-itinerary", state: { withAI: false, budget: 503, nights: 7 } });
    fireEvent.change(screen.getByLabelText("destination"), { target: { value: "Galicia" } });
    fireEvent.click(screen.getByRole("button", { name: "planTrip.saveDraft" }));

    expect(storedDraftOf("user-1").values).toMatchObject({ budget: "503", startDate: "2026-10-01", endDate: "2026-10-08" });
  });

  it("puts the calculator's budget on an unfinished trip that had none, and never over one it had", () => {
    const fromCalculator = { pathname: "/create-itinerary", state: { withAI: false, budget: 503, nights: 7 } };
    storeDraft("user-1", { currency: "USD" });
    const { unmount } = renderPage(fromCalculator);
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));
    fireEvent.click(screen.getByRole("button", { name: "planTrip.saveDraft" }));
    expect(storedDraftOf("user-1").values).toMatchObject({ budget: "503", currency: "EUR" });
    unmount();

    storeDraft("user-1", { budget: "900" });
    renderPage(fromCalculator);
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));
    fireEvent.click(screen.getByRole("button", { name: "planTrip.saveDraft" }));
    expect(storedDraftOf("user-1").values.budget).toBe("900");
  });

  // Leaving is never losing: the trip is offered again the next time.
  it("keeps what is written and goes back where the person was when they save it for later", () => {
    render(
      <MemoryRouter initialEntries={["/explore", { pathname: "/create-itinerary", state: { withAI: false } }]} initialIndex={1}>
        <Routes>
          <Route path="/explore" element={<p>explore page</p>} />
          <Route path="/create-itinerary" element={<CreateItinerary />} />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText("destination"), { target: { value: "Galicia" } });

    fireEvent.click(screen.getByRole("button", { name: "planTrip.saveDraft" }));

    expect(screen.getByText("explore page")).toBeInTheDocument();
    expect(storedDraftOf("user-1").values.destination.name).toBe("Galicia");
  });
});

describe("CreateItinerary: days of the plan and dates of the trip", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockAuthUser = { id: "user-1" };
  });
  afterEach(() => jest.useRealTimers());

  const nextStep = () => act(async () => { fireEvent.click(screen.getByRole("button", { name: /itinerary\.nextStep/ })); });
  const endTripOnThenOpenPlaces = async (places) => {
    storeDraft("user-1", { step: 0 });
    localStorage.setItem(itineraryDraftKey("user-1"), JSON.stringify({
      ...storedDraftOf("user-1"),
      values: { ...storedDraftOf("user-1").values, startDate: "2026-10-01", endDate: "2026-10-01", places },
      days: [1],
    }));
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));
    fireEvent.change(screen.getByLabelText("end date"), { target: { value: "2026-10-07" } });
    await nextStep();
  };

  // Regression: a 7-day trip opened its plan with 1 day, and "Set to 7 days" had to be pressed every time.
  it("gives the plan a day for each day of the trip while it has no places", async () => {
    await endTripOnThenOpenPlaces([]);

    expect(screen.getByText("days:1,2,3,4,5,6,7")).toBeInTheDocument();
  });

  it("leaves the days of a plan that already has places to the person", async () => {
    await endTripOnThenOpenPlaces([{ dayNumber: 1, infoPlace: { name: "Covadonga" } }]);

    expect(screen.getByText("days:1")).toBeInTheDocument();
  });
});

describe("CreateItinerary: kind of vehicle in a draft", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
  });
  afterEach(() => {
    jest.useRealTimers();
    mockProfileVehicleType = null;
  });

  // Regression: a draft brought back before the profile arrived lost its van to the profile's.
  it("keeps the van of a draft brought back before the profile arrived", () => {
    storeDraft("user-1", { vehicleType: "camper_van" });
    const { rerender } = renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    mockProfileVehicleType = "motorhome";
    rerenderPage(rerender);
    fireEvent.change(screen.getByLabelText("destination"), { target: { value: "Galicia" } });
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(storedDraftOf("user-1").values.vehicleType).toBe("camper_van");
  });

  // Regression-in-waiting: the profile's vehicle would be put back over the one taken off in the draft.
  it("brings back a draft with no vehicle as it was, not with the profile's", () => {
    mockProfileVehicleType = "motorhome";
    storeDraft("user-1", { vehicleType: null });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    fireEvent.change(screen.getByLabelText("destination"), { target: { value: "Galicia" } });
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(storedDraftOf("user-1").values.vehicleType).toBeNull();
  });
});

describe("CreateItinerary: saving the vehicle in Mi furgo", () => {
  afterEach(() => {
    mockCanSaveToProfile = false;
    mockSaveToProfile.mockReset();
  });

  it("saves the vehicle of the trip in the profile when the person asks", async () => {
    mockCanSaveToProfile = true;
    mockSaveToProfile.mockResolvedValue(undefined);
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "save to profile" }));

    await waitFor(() => expect(mockSaveToProfile).toHaveBeenCalledWith("camper_van"));
  });

  it("asks for a connection when saving it fails offline", async () => {
    mockCanSaveToProfile = true;
    mockSaveToProfile.mockRejectedValue(new Error("Failed to fetch"));
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "save to profile" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("vehicle.needsConnection"));
  });

  it("does not offer it when the profile already has a vehicle", () => {
    mockCanSaveToProfile = false;
    renderPage();

    expect(screen.queryByRole("button", { name: "save to profile" })).toBeNull();
  });
});

// Regression: on a phone, "save" on the last step did nothing when a field of an earlier step was
// wrong: it tried to focus a field that was not on screen and said nothing.
describe("CreateItinerary: saving with a field to fix on an earlier step", () => {
  afterEach(() => jest.useRealTimers());
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    jest.clearAllMocks();
    mockAuthUser = { id: "user-1" };
  });

  it("goes back to that step and says what to fix, instead of saving", async () => {
    storeDraft("user-1", { step: 1, destination: { name: "Typed, not chosen from the list" } });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "planTrip.saveTrip" })); });

    expect(screen.getByRole("heading", { name: "planTrip.basicsTitle" })).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith(expect.any(String));
    expect(createItinerary).not.toHaveBeenCalled();
  });
});

describe("CreateItinerary: errors", () => {
  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
  });

  // Regression: an end date before the start showed the browser's own warning, a third look for errors.
  it("checks the fields itself, without the browser's own warning", () => {
    const { container } = renderPage();

    expect(container.querySelector("form").noValidate).toBe(true);
  });
});

describe("CreateItinerary: by hand, in two steps", () => {
  afterEach(() => jest.useRealTimers());
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    jest.clearAllMocks();
    mockAuthUser = { id: "user-1" };
    mockMe = { id: "user-1" };
  });

  it("saves the trip private, named after where it goes, without asking for a title", async () => {
    toast.promise.mockImplementation((promise) => promise);
    createItinerary.mockResolvedValue({ id: "trip-1" });
    renderPage();

    fireEvent.change(screen.getByLabelText("destination"), { target: { value: "Galicia" } });
    window.scrollTo = jest.fn();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "itinerary.nextStep" })); });
    // Regression: on a computer the second step opened halfway down, where the button of the first was.
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    expect(createItinerary).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "planTrip.saveTrip" })); });

    const saved = JSON.parse(createItinerary.mock.calls[0][0].get("itinerary"));
    expect(saved.title).toMatch(/^planTrip\.routeTitle/);
    expect(saved.isPublic).toBe(false);
  });

  it("does not go on without a destination", () => {
    renderPage();

    expect(screen.getByRole("button", { name: "itinerary.nextStep" })).toBeDisabled();
  });

  it("goes back from the days to the basics", () => {
    storeDraft("user-1", { step: 1 });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    fireEvent.click(screen.getByRole("button", { name: "itinerary.backStep" }));

    expect(screen.getByRole("heading", { name: "planTrip.basicsTitle" })).toBeInTheDocument();
  });
});

// Regression: a budget of -50 let them go on to the places, and was only refused when saving the trip.
describe("CreateItinerary: going on to the next step", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockAuthUser = { id: "user-1" };
  });
  afterEach(() => jest.useRealTimers());

  const nextFromBasics = async (budget) => {
    storeDraft("user-1", { budget, currency: "EUR" });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /itinerary\.nextStep/ })); });
  };

  it("stays on the basics when the budget is negative", async () => {
    await nextFromBasics("-50");

    expect(screen.getByRole("heading", { name: "planTrip.basicsTitle" })).toBeInTheDocument();
  });

  // Regression: the error stayed on the screen once the field was put right.
  it("takes the error away as soon as the field is right", async () => {
    await nextFromBasics("-50");
    expect(screen.getByText("budget error")).toBeInTheDocument();

    await act(async () => { fireEvent.change(screen.getByLabelText("budget"), { target: { value: "50" } }); });

    expect(screen.queryByText("budget error")).not.toBeInTheDocument();
  });

  it("goes on to the places with a budget that is not negative", async () => {
    await nextFromBasics("300");

    expect(screen.getByRole("heading", { name: "planTrip.daysTitle" })).toBeInTheDocument();
  });
});

describe("CreateItinerary: the old AI form", () => {
  beforeEach(() => {
    localStorage.clear();
    mockAuthUser = { id: "user-1" };
  });

  // Planning with AI was a form of its own; its old draft is not left behind on the device.
  it("does not leave a draft of the old AI form on the device", () => {
    localStorage.setItem(itineraryDraftKey("user-1", ITINERARY_DRAFT_KINDS.AI_PLAN), serializeItineraryDraft({ values: { title: "Plan" }, days: [1], step: 0 }, SAVED_AT));

    renderPage();

    expect(localStorage.getItem(itineraryDraftKey("user-1", ITINERARY_DRAFT_KINDS.AI_PLAN))).toBeNull();
  });
});

describe("CreateItinerary: the budget the AI estimates", () => {
  afterEach(() => jest.useRealTimers());
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockAuthUser = { id: "user-1" };
  });

  const generateOnPlacesStep = (draft) => {
    storeDraft("user-1", { step: 1, ...draft });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));
    fireEvent.click(screen.getByRole("button", { name: "AI estimate" }));
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });
  };

  // Planning with AI kept what it estimated; now that it is a step of this form, it does too.
  it("keeps it, in euros, when the person wrote no budget", () => {
    generateOnPlacesStep();

    expect(storedDraftOf("user-1").values).toEqual(expect.objectContaining({ budget: "640", currency: "EUR" }));
  });

  it("leaves the budget the person wrote", () => {
    generateOnPlacesStep({ budget: "300", currency: "USD" });

    expect(storedDraftOf("user-1").values).toEqual(expect.objectContaining({ budget: "300", currency: "USD" }));
  });
});

describe("CreateItinerary: how it opens", () => {
  beforeEach(() => {
    localStorage.clear();
    mockAuthUser = { id: "user-1" };
    mockMe = { id: "user-1" };
    mockBillingOn = false;
  });

  it("opens on planning with AI, and lets the person do it by hand and come back", () => {
    renderPage("/create-itinerary");
    expect(screen.getByRole("heading", { name: "planTrip.formTitle" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "home.planByHand" }));
    expect(screen.getByRole("heading", { name: "planTrip.basicsTitle" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "itinerary.backStep" }));
    expect(screen.getByRole("heading", { name: "planTrip.formTitle" })).toBeInTheDocument();
  });

  // Regression: someone without the AI filled in what they wanted to meet the offer only at the end.
  it("tells someone known not to have the AI before they fill anything in, with the way to go on by hand", () => {
    mockBillingOn = true;
    mockMe = { id: "user-1", isPremium: false, role: "user" };
    renderPage("/create-itinerary");

    expect(screen.getByText("premium.requiredTitle")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "planTrip.submit" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "home.planByHand" }));
    expect(screen.getByRole("heading", { name: "planTrip.basicsTitle" })).toBeInTheDocument();
  });
});

describe("CreateItinerary: a route made by the AI", () => {
  const route = {
    places: [
      { title: "Oviedo", dayNumber: 1, category: "culture", latitude: 43.36, longitude: -5.84 },
      { title: "Camping Cudillero", dayNumber: 1, category: "camping", latitude: 43.56, longitude: -6.14 },
      { title: "Luarca", dayNumber: 2, category: "beach", latitude: 43.54, longitude: -6.53 },
    ],
  };
  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
    mockAuthUser = { id: "user-1" };
    mockMe = { id: "user-1" };
    mockBillingOn = false;
  });

  const askForRoute = async () => {
    renderPage("/create-itinerary");
    fireEvent.click(screen.getByRole("button", { name: "pick destination" }));
    fireEvent.click(screen.getByRole("button", { name: "planTrip.interest.coves" }));
    fireEvent.click(screen.getByRole("button", { name: "planTrip.moreDays" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "planTrip.submit" })); });
  };

  it("asks the AI for the place, the days and the wishes chosen, without a title", async () => {
    generateSmartItinerary.mockResolvedValue(route);

    await askForRoute();

    expect(generateSmartItinerary).toHaveBeenCalledWith(expect.objectContaining({
      destination: "Asturias", days: 5, intention: "planTrip.interest.coves",
    }));
  });

  it("does not ask the AI anything without a destination", async () => {
    renderPage("/create-itinerary");

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "planTrip.submit" })); });

    expect(generateSmartItinerary).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "planTrip.formTitle" })).toBeInTheDocument();
  });

  it("shows the route by days, and saves it private with a title of its own", async () => {
    generateSmartItinerary.mockResolvedValue(route);
    toast.promise.mockImplementation((promise) => promise);
    createItinerary.mockResolvedValue({ id: "trip-1" });
    await askForRoute();

    expect(screen.getByRole("heading", { name: /Oviedo/ })).toBeInTheDocument();
    expect(screen.getByText("planTrip.review")).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "planTrip.save" })); });

    const saved = JSON.parse(createItinerary.mock.calls[0][0].get("itinerary"));
    expect(saved.title).toMatch(/^planTrip\.routeTitle/);
    expect(saved.isPublic).toBe(false);
    expect(saved.places.map(({ infoPlace }) => infoPlace.name)).toEqual(["Oviedo", "Camping Cudillero", "Luarca"]);
  });

  it("opens the stop to be changed where the stops are edited", async () => {
    generateSmartItinerary.mockResolvedValue(route);
    await askForRoute();

    fireEvent.click(screen.getByRole("button", { name: 'planTrip.changePlace:{"place":"Luarca"}' }));

    expect(screen.getByRole("heading", { name: "planTrip.daysTitle" })).toBeInTheDocument();
    expect(screen.getByText("open place:2")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /itinerary\.backStep/ }));
    expect(screen.getByText("planTrip.ready")).toBeInTheDocument();
  });

  const openWithPlaces = (places) => {
    localStorage.setItem(itineraryDraftKey("user-1"), serializeItineraryDraft({
      values: { title: "", destination: mockAsturias, startDate: "2026-10-01", endDate: "2026-10-02", places },
      days: [1, 2], step: 0, view: "ai",
    }));
    renderPage({ pathname: "/create-itinerary", state: { resumeDraft: true } });
  };
  const formPlace = (name, extra) => ({ category: "culture", dayNumber: 1, infoPlace: { name, label: name, coordinates: { lat: 43, lon: -5 } }, ...extra });

  // Regression: the stops put by hand disappeared, without a word, on asking the AI for a route.
  it("keeps the stops the person put themselves, but not those of the route before", async () => {
    generateSmartItinerary.mockResolvedValue(route);
    openWithPlaces([formPlace("Casa de la abuela"), formPlace("Gijón", { madeByAI: { name: "Gijón", category: "culture", description: "" } })]);

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "planTrip.submit" })); });

    expect(generateSmartItinerary).toHaveBeenCalledWith(expect.objectContaining({ keepPlaces: [{ name: "Casa de la abuela", dayNumber: 1 }] }));
    expect(screen.getAllByText(/Casa de la abuela/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Gijón/)).not.toBeInTheDocument();
  });

  // Regression: a stop of the AI's route changed by hand was lost on asking for another route.
  it.each([
    ["place", { madeByAI: { name: "Gijón", category: "culture", description: "" } }],
    ["type", { madeByAI: { name: "Cimavilla", category: "city", description: "" } }],
    ["description", { description: "Comer en el puerto", madeByAI: { name: "Cimavilla", category: "culture", description: "" } }],
  ])("keeps a stop of the AI's whose %s the person has changed", async (_part, extra) => {
    generateSmartItinerary.mockResolvedValue(route);
    openWithPlaces([formPlace("Cimavilla", extra)]);

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "planTrip.submit" })); });

    expect(generateSmartItinerary).toHaveBeenCalledWith(expect.objectContaining({ keepPlaces: [{ name: "Cimavilla", dayNumber: 1 }] }));
  });

  // Regression: saving did nothing while the full profile had not arrived.
  it("saves the trip even when the full profile could not be loaded", async () => {
    mockMe = null;
    generateSmartItinerary.mockResolvedValue(route);
    toast.promise.mockImplementation((promise) => promise);
    createItinerary.mockResolvedValue({ id: "trip-1" });
    await askForRoute();

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "planTrip.save" })); });

    expect(JSON.parse(createItinerary.mock.calls[0][0].get("itinerary")).userId).toBe("user-1");
  });

  it("goes back to what was asked, still filled in, when the AI fails", async () => {
    generateSmartItinerary.mockRejectedValue(new Error("timeout"));

    await askForRoute();

    expect(screen.getByRole("alert")).toHaveTextContent("itineraryForm.generateTimeout planTrip.nothingLost");
    expect(screen.getByRole("button", { name: "planTrip.tryAgain" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "planTrip.interest.coves" })).toHaveAttribute("aria-pressed", "true");
  });

  it("does not show a route that arrives after giving up on it", async () => {
    let answer;
    generateSmartItinerary.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    await askForRoute();

    fireEvent.click(screen.getByRole("button", { name: "common.cancel" }));
    await act(async () => { answer(route); });

    expect(screen.getByRole("heading", { name: "planTrip.formTitle" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Oviedo/ })).not.toBeInTheDocument();
  });
});
