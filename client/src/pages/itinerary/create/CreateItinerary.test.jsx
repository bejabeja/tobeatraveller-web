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

// The sections are other tests' business: only the title is needed here, wired to the form like the real one.
jest.mock("../sectionsForm/BasicInfoForm", () => {
  const React = require("react");
  const { useController } = require("react-hook-form");
  return {
    __esModule: true,
    default: function MockBasicInfoForm({ control, onSaveVehicleToProfile }) {
      const { field } = useController({ control, name: "title" });
      const { field: vehicleType } = useController({ control, name: "vehicleType" });
      return React.createElement(React.Fragment, null,
        React.createElement("input", { "aria-label": "title", ...field }),
        onSaveVehicleToProfile && React.createElement("button", { type: "button", onClick: () => onSaveVehicleToProfile(vehicleType.value) }, "save to profile"),
        React.createElement("button", { type: "button", onClick: () => vehicleType.onChange(null) }, "no vehicle"),
        React.createElement("button", { type: "button", onClick: () => vehicleType.onChange("camper_van") }, "camper van"),
      );
    },
  };
});
jest.mock("../sectionsForm/BudgetForm", () => ({ __esModule: true, default: () => null }));
jest.mock("../sectionsForm/DatesForm", () => {
  const React = require("react");
  const { useController } = require("react-hook-form");
  return {
    __esModule: true,
    default: function MockDatesForm({ control }) {
      const { field: endDate } = useController({ control, name: "endDate" });
      return React.createElement("input", { "aria-label": "end date", ...endDate });
    },
  };
});
jest.mock("../sectionsForm/GalleryUpload", () => ({ __esModule: true, default: ({ images }) => <p>gallery:{images.length}</p> }));
jest.mock("../sectionsForm/ImageUpload", () => ({ __esModule: true, default: ({ imageUrl }) => <p>cover:{imageUrl}</p> }));
jest.mock("../../../utils/itineraryDraftPhotos", () => ({
  saveItineraryDraftPhotos: jest.fn(),
  readItineraryDraftPhotos: jest.fn(() => Promise.resolve(null)),
  clearItineraryDraftPhotos: jest.fn(),
}));
jest.mock("../sectionsForm/PlacesForm", () => ({
  __esModule: true,
  default: ({ onEstimatedBudget, days, autoGenerate }) => (
    <>
      <button type="button" onClick={() => onEstimatedBudget(640)}>AI estimate</button>
      <p>days:{days.join(",")}</p>
      {autoGenerate && <p>making the route with AI</p>}
    </>
  ),
}));
jest.mock("../sectionsForm/TravellersForm", () => ({ __esModule: true, default: () => null }));
jest.mock("../sectionsForm/VisibilityForm", () => ({ __esModule: true, default: ({ publishNotice }) => publishNotice }));

import toast from "react-hot-toast";
import { createItinerary } from "../../../services/itinerary";
import { clearItineraryDraftPhotos, readItineraryDraftPhotos } from "../../../utils/itineraryDraftPhotos";
import CreateItinerary from "./CreateItinerary";

const SAVED_AT = new Date("2026-09-20T10:00:00Z");
const SAVE_PAUSE_MS = 700;

const storeDraft = (userId, { title = "Ruta por Portugal", step = 0, isPublic, vehicleType, budget, currency } = {}) => localStorage.setItem(
  itineraryDraftKey(userId),
  serializeItineraryDraft({ values: { title, destination: { name: "Lisboa" }, places: [], isPublic, vehicleType, budget, currency }, days: [1, 2], step, pace: "relaxed" }, SAVED_AT),
);
const storedDraftOf = (userId) => JSON.parse(localStorage.getItem(itineraryDraftKey(userId)));

const renderPage = () => render(<MemoryRouter><CreateItinerary /></MemoryRouter>);
const rerenderPage = (rerender) => rerender(<MemoryRouter><CreateItinerary /></MemoryRouter>);

describe("CreateItinerary draft", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockAuthUser = { id: "user-1" };
  });
  afterEach(() => jest.useRealTimers());

  it("opens straight on the form when there is nothing unfinished", () => {
    renderPage();

    expect(screen.getByLabelText("title")).toBeInTheDocument();
    expect(screen.queryByText("createItinerary.draftTitle")).not.toBeInTheDocument();
  });

  it("offers to continue an unfinished trip, saying which one and when, instead of showing an empty form", () => {
    storeDraft("user-1");
    renderPage();

    expect(screen.getByText("createItinerary.draftTitle")).toBeInTheDocument();
    expect(screen.getByText(/Ruta por Portugal/)).toBeInTheDocument();
    expect(screen.getByText(/Sep 20, 2026/)).toBeInTheDocument();
    // The photos come back with the draft now: no warning that they were lost.
    expect(screen.queryByText("createItinerary.draftNote")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("title")).not.toBeInTheDocument();
  });

  it("brings back what was written when the person continues", () => {
    storeDraft("user-1");
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    expect(screen.getByLabelText("title")).toHaveValue("Ruta por Portugal");
    expect(screen.queryByText("createItinerary.draftTitle")).not.toBeInTheDocument();
  });

  it("brings back what was written without asking again when the person comes from the link to pick it up", () => {
    storeDraft("user-1");

    render(<MemoryRouter initialEntries={[{ pathname: "/create-itinerary", state: { resumeDraft: true } }]}><CreateItinerary /></MemoryRouter>);

    expect(screen.getByLabelText("title")).toHaveValue("Ruta por Portugal");
    expect(screen.queryByText("createItinerary.draftTitle")).not.toBeInTheDocument();
  });

  it("starts from nothing, and forgets the draft, when the person starts a new one", () => {
    storeDraft("user-1");
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftDiscard" }));

    expect(screen.getByLabelText("title")).toHaveValue("");
    expect(localStorage.getItem(itineraryDraftKey("user-1"))).toBeNull();
  });

  it("does not offer the unfinished trip of another account", () => {
    storeDraft("user-2");
    renderPage();

    expect(screen.getByLabelText("title")).toBeInTheDocument();
    expect(screen.queryByText("createItinerary.draftTitle")).not.toBeInTheDocument();
  });

  it("saves what is being written after a short pause, so closing the tab loses almost nothing", () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("title"), { target: { value: "Ruta por Galicia" } });
    expect(storedDraftOf("user-1")).toBeNull();
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(storedDraftOf("user-1").values.title).toBe("Ruta por Galicia");
  });

  // A new trip used to start as "adventure", then as "road trip", which only repeated "by van":
  // nothing is picked for the person now.
  it("starts a new trip with no category picked for the person", () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("title"), { target: { value: "Ruta por Galicia" } });
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(storedDraftOf("user-1").values.category).toBeNull();
  });

  // Regression-in-waiting: a new trip had no vehicle unless the profile had one, so it missed the van filter.
  it("starts a new trip as done in a van when the profile has no vehicle", () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("title"), { target: { value: "Ruta por Galicia" } });
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(storedDraftOf("user-1").values.vehicleType).toBe("camper_van");
  });

  it("starts a new trip with the kind of van on the profile", () => {
    mockProfileVehicleType = "motorhome";
    renderPage();

    fireEvent.change(screen.getByLabelText("title"), { target: { value: "Ruta por Galicia" } });
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(storedDraftOf("user-1").values.vehicleType).toBe("motorhome");
    mockProfileVehicleType = null;
  });

  // Regression: picking again the van the form started with left it looking untouched, so a profile
  // arriving later replaced the person's choice.
  it("keeps the van the person picked again over the profile's that arrives later", () => {
    const { rerender } = renderPage();
    fireEvent.change(screen.getByLabelText("title"), { target: { value: "Ruta por Galicia" } });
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

    expect(storedDraftOf("user-1").values.title).toBe("Ruta por Portugal");
  });

  it("forgets the draft when the person cancels and confirms discarding what they wrote", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("title"), { target: { value: "Ruta por Galicia" } });
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });
    expect(storedDraftOf("user-1")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "common.cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "common.discard" }));

    expect(localStorage.getItem(itineraryDraftKey("user-1"))).toBeNull();
  });

  // Regression: discarding a half-written trip took the person to their profile, not back where they were.
  it("goes back to the page the person came from after discarding what they wrote", () => {
    render(
      <MemoryRouter initialEntries={["/explore", "/itinerary/create"]} initialIndex={1}>
        <Routes>
          <Route path="/explore" element={<p>explore page</p>} />
          <Route path="/itinerary/create" element={<CreateItinerary />} />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText("title"), { target: { value: "Ruta por Galicia" } });

    fireEvent.click(screen.getByRole("button", { name: "common.cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "common.discard" }));

    expect(screen.getByText("explore page")).toBeInTheDocument();
  });
});

describe("CreateItinerary: days without places", () => {
  const continueDraft = (draft) => {
    storeDraft("user-1", { step: 4, ...draft });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));
  };

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
  });
  afterEach(() => jest.useRealTimers());

  // Regression-in-waiting: it was only found out as a refusal after pressing the button to publish.
  it("says before publishing which days have no places", () => {
    continueDraft({ isPublic: true });

    expect(screen.getByRole("status")).toHaveTextContent('createItinerary.emptyDaysDesc:{"days":"1, 2","count":2}');
  });

  it("says nothing for a private trip, which does not need them", () => {
    continueDraft({ isPublic: false });

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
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
    storeDraft("user-1", { step: 1 });
    localStorage.setItem(itineraryDraftKey("user-1"), JSON.stringify({
      ...storedDraftOf("user-1"),
      values: { ...storedDraftOf("user-1").values, startDate: "2026-10-01", endDate: "2026-10-01", places },
      days: [1],
    }));
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));
    fireEvent.change(screen.getByLabelText("end date"), { target: { value: "2026-10-07" } });
    await nextStep();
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
    fireEvent.change(screen.getByLabelText("title"), { target: { value: "Ruta por Galicia" } });
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(storedDraftOf("user-1").values.vehicleType).toBe("camper_van");
  });

  // Regression-in-waiting: the profile's vehicle would be put back over the one taken off in the draft.
  it("brings back a draft with no vehicle as it was, not with the profile's", () => {
    mockProfileVehicleType = "motorhome";
    storeDraft("user-1", { vehicleType: null });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    fireEvent.change(screen.getByLabelText("title"), { target: { value: "Ruta por Galicia" } });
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
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    jest.clearAllMocks();
  });
  afterEach(() => jest.useRealTimers());

  it("goes back to that step and says what to fix, instead of saving", async () => {
    // The draft's destination was typed, not chosen from the list.
    storeDraft("user-1", { step: 4 });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "itinerary.createItineraryBtn" }));
    });

    expect(screen.getByRole("heading", { name: "itinerary.step0Title" })).toBeInTheDocument();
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

describe("CreateItinerary: moving between steps", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockAuthUser = { id: "user-1" };
  });
  afterEach(() => jest.useRealTimers());

  const continueDraftOnStep = (step) => {
    storeDraft("user-1", { step });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));
  };

  // Regression: going back three steps took three taps on "Back".
  it("goes back to a step already done in one tap", () => {
    continueDraftOnStep(3);

    fireEvent.click(screen.getByRole("button", { name: 'itinerary.backToStep:{"step":1}' }));

    expect(screen.getByRole("heading", { name: "itinerary.step0Title" })).toBeInTheDocument();
  });

  it("offers no jump to a step not reached yet", () => {
    continueDraftOnStep(1);

    expect(screen.getAllByRole("button", { name: /^itinerary\.backToStep/ })).toHaveLength(1);
  });

  // Regression: past the first step the only way out was "Back" step by step, or leaving through the menu.
  it("lets them cancel from any step, asking before throwing away what was written", () => {
    continueDraftOnStep(3);

    fireEvent.click(screen.getByRole("button", { name: "common.cancel" }));

    expect(screen.getByRole("button", { name: "common.discard" })).toBeInTheDocument();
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

  const nextFromBudgetStep = async (budget) => {
    storeDraft("user-1", { step: 2, budget, currency: "EUR" });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /itinerary\.nextStep/ })); });
  };

  it("stays on the budget step when the budget is negative", async () => {
    await nextFromBudgetStep("-50");

    expect(screen.getByRole("heading", { name: "itinerary.step2Title" })).toBeInTheDocument();
  });

  it("goes on to the places with a budget that is not negative", async () => {
    await nextFromBudgetStep("300");

    expect(screen.getByRole("heading", { name: "itinerary.step3Title" })).toBeInTheDocument();
  });
});

describe("CreateItinerary: the photos of an unfinished trip", () => {
  afterEach(() => jest.useRealTimers());
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockAuthUser = { id: "user-1" };
    URL.createObjectURL = jest.fn(() => "blob:cover");
    URL.revokeObjectURL = jest.fn();
  });

  // Regression: the photos were only on the screen, and reloading the page lost them.
  it("brings back the cover and the gallery chosen before, with the rest of the trip", async () => {
    const cover = new File(["c"], "cover.jpg", { type: "image/jpeg" });
    readItineraryDraftPhotos.mockResolvedValueOnce({ cover, gallery: [new File(["g"], "g.jpg", { type: "image/jpeg" })] });
    storeDraft("user-1", { step: 4 });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    expect(await screen.findByText("cover:blob:cover")).toBeInTheDocument();
    expect(screen.getByText("gallery:1")).toBeInTheDocument();
    expect(URL.createObjectURL).toHaveBeenCalledWith(cover);
  });

  it("forgets them with the draft when the person starts a new one", () => {
    storeDraft("user-1");
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftDiscard" }));

    expect(clearItineraryDraftPhotos).toHaveBeenCalledWith("user-1");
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
    storeDraft("user-1", { step: 3, ...draft });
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

describe("CreateItinerary: plan it with AI from the first step", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockAuthUser = { id: "user-1" };
    mockMe = { id: "user-1" };
    mockBillingOn = false;
  });
  afterEach(() => jest.useRealTimers());

  const openDraftOnFirstStep = () => {
    storeDraft("user-1");
    localStorage.setItem(itineraryDraftKey("user-1"), JSON.stringify({
      ...storedDraftOf("user-1"),
      values: {
        ...storedDraftOf("user-1").values,
        destination: { name: "Lisboa", label: "Lisboa, Portugal", coordinates: { lat: 38.72, lon: -9.14 } },
        startDate: "2026-10-01", endDate: "2026-10-05",
      },
    }));
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));
  };

  // Regression: the AI was only reached on the fourth step, after the travellers and the budget.
  it("asks only for the dates and what the person wants, then makes the route on the places step", async () => {
    openDraftOnFirstStep();

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /itinerary\.planWithAI$/ })); });
    fireEvent.change(screen.getByLabelText("createExperience.lookingFor"), { target: { value: "Playas tranquilas" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /itinerary\.planWithAIGo/ })); });

    expect(screen.getByText("making the route with AI")).toBeInTheDocument();
    expect(screen.getByText("itinerary.step3Title")).toBeInTheDocument();
  });

  it("goes step by step, without the AI, when the person presses Next", async () => {
    openDraftOnFirstStep();

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /itinerary\.nextStep/ })); });

    expect(screen.getByText("itinerary.step1Title")).toBeInTheDocument();
    expect(screen.queryByLabelText("createExperience.lookingFor")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /itinerary\.planWithAIGo/ })).not.toBeInTheDocument();
  });

  // Regression: someone without the AI went through the dates and the wishes to meet the offer only on the places step.
  it("shows the offer to upgrade right away to someone known not to have the AI, and stays on the first step", async () => {
    mockBillingOn = true;
    mockMe = { id: "user-1", isPremium: false, role: "user" };
    openDraftOnFirstStep();

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /itinerary\.planWithAI$/ })); });

    expect(screen.getByText("premium.requiredTitle")).toBeInTheDocument();
    expect(screen.queryByLabelText("createExperience.lookingFor")).not.toBeInTheDocument();
  });

  it("cannot be pressed before the trip has a title and a destination", () => {
    renderPage();

    expect(screen.getByRole("button", { name: /itinerary\.planWithAI$/ })).toBeDisabled();
  });
});
