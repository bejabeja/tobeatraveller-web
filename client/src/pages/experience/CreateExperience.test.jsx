import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ITINERARY_DRAFT_KINDS, itineraryDraftKey, serializeItineraryDraft } from "@tobeatraveller/shared";

let mockMe = { id: "user-1", isPremium: true };
let mockBillingEnabled = true;
let mockAppConfigLoaded = true;
let mockAppConfigFailed = false;
const mockDispatch = jest.fn();

jest.mock("react-redux", () => ({
  useSelector: (selector) => selector(),
  useDispatch: () => mockDispatch,
}));
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("@tobeatraveller/shared"),
  selectBillingEnabled: () => mockBillingEnabled,
  selectAppConfigLoaded: () => mockAppConfigLoaded,
  selectAppConfigFailed: () => mockAppConfigFailed,
  loadAppConfig: () => "load-app-config",
}));
jest.mock("../../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "user-1" }) }));
jest.mock("../../store/user/userInfoSelectors", () => ({ selectMe: () => mockMe }));
jest.mock("../../store/user/userInfoActions", () => ({ setUserInfo: jest.fn(), setUserInfoItineraries: jest.fn() }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, vars) => (vars ? `${key}:${JSON.stringify(vars)}` : key),
    i18n: { resolvedLanguage: "en", language: "en" },
  }),
}));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: Object.assign(jest.fn(), { error: jest.fn(), success: jest.fn() }) }));
jest.mock("../../services/itineraries", () => ({ GENERATE_TIMEOUT_MESSAGE: "timeout", generateSmartItinerary: jest.fn() }));
jest.mock("../../services/itinerary", () => ({ createItinerary: jest.fn() }));
jest.mock("../../hooks/useGeocodeSearch", () => ({ useGeocodeSearch: () => ({ searchDestinations: jest.fn(), reverseGeocode: jest.fn() }) }));
jest.mock("../../hooks/useCurrentLocation", () => ({
  useCurrentLocation: () => ({ getCurrentLocation: jest.fn(), getLocationIfPermitted: jest.fn(), loading: false }),
}));
jest.mock("../../utils/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("../../components/featureLoadState/FeatureLoadState", () => ({ status, onRetry }) => (
  status === "premium" ? "premium-gate" : <button type="button" onClick={onRetry}>{`${status}-state`}</button>
));
jest.mock("../../components/modal/Modal", () => () => null);
jest.mock("../../components/form/UseCurrentLocationButton", () => () => null);
jest.mock("../itinerary/sectionsForm/ImageUpload", () => () => null);
jest.mock("./ExperienceStartDate", () => () => null);

import toast from "react-hot-toast";
import { createItinerary } from "../../services/itinerary";
import CreateExperience from "./CreateExperience";

const SAVED_AT = new Date("2026-09-20T10:00:00Z");
const SAVE_PAUSE_MS = 700;
const AI_PLAN = ITINERARY_DRAFT_KINDS.AI_PLAN;
const FORM = ITINERARY_DRAFT_KINDS.FORM;

const STEP = { _key: "s1", name: "Praia da Bordeira", description: "Una playa", category: "beach", dayNumber: 1, lat: 1, lon: 2, mood: null, personalNote: "" };

const storeDraft = (userId, kind, { step = 1, title = "Ruta por Portugal", places = [STEP], budget } = {}) => localStorage.setItem(
  itineraryDraftKey(userId, kind),
  serializeItineraryDraft({
    values: { title, destination: { name: "Lisboa", label: "Lisboa, Portugal", coordinates: { lat: 38, lon: -9 } }, destQuery: "Lisboa", days: 3, startDate: null, category: "relax", travelers: 2, budget, intention: "Surf", isPublic: false, places },
    step,
    pace: "relaxed",
  }, SAVED_AT),
);
const storedDraftOf = (userId, kind) => JSON.parse(localStorage.getItem(itineraryDraftKey(userId, kind)));

const renderPage = () => render(<MemoryRouter><CreateExperience /></MemoryRouter>);

describe("CreateExperience draft", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockMe = { id: "user-1", isPremium: true };
  });
  afterEach(() => jest.useRealTimers());

  it("opens straight on the form when there is nothing unfinished", () => {
    renderPage();

    expect(screen.getByText("createExperience.heroInput")).toBeInTheDocument();
    expect(screen.queryByText("createItinerary.draftTitle")).not.toBeInTheDocument();
  });

  it("offers to continue the plan the AI wrote, instead of an empty form", () => {
    storeDraft("user-1", AI_PLAN);
    renderPage();

    expect(screen.getByText("createItinerary.draftTitle")).toBeInTheDocument();
    expect(screen.getByText(/Ruta por Portugal/)).toBeInTheDocument();
    expect(screen.queryByText("createExperience.heroInput")).not.toBeInTheDocument();
  });

  it("brings the plan back on the review screen, with what the person had written", () => {
    storeDraft("user-1", AI_PLAN);
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    expect(screen.getByText("createExperience.heroReview")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("createExperience.namePlaceholder")).toHaveValue("Ruta por Portugal");
  });

  it("brings back what was chosen, on the first screen, when no plan had been written yet", () => {
    storeDraft("user-1", AI_PLAN, { step: 0, places: [] });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    expect(screen.getByText("createExperience.heroInput")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("createExperience.destPlaceholder")).toHaveValue("Lisboa");
  });

  it("starts from nothing, and forgets the draft, when the person starts a new one", () => {
    storeDraft("user-1", AI_PLAN);
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftDiscard" }));

    expect(screen.getByText("createExperience.heroInput")).toBeInTheDocument();
    expect(localStorage.getItem(itineraryDraftKey("user-1", AI_PLAN))).toBeNull();
  });

  // Regression-in-waiting: each way of starting a trial keeps its own, or one would offer the other's.
  it("does not offer what was left in the other form", () => {
    storeDraft("user-1", FORM);
    renderPage();

    expect(screen.queryByText("createItinerary.draftTitle")).not.toBeInTheDocument();
    expect(screen.getByText("createExperience.heroInput")).toBeInTheDocument();
  });

  it("does not offer the unfinished plan of another account", () => {
    storeDraft("user-2", AI_PLAN);
    renderPage();

    expect(screen.queryByText("createItinerary.draftTitle")).not.toBeInTheDocument();
  });

  it("saves the plan as it is edited, so closing the tab does not lose what a generation cost", () => {
    storeDraft("user-1", AI_PLAN);
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    fireEvent.change(screen.getByPlaceholderText("createExperience.namePlaceholder"), { target: { value: "Ruta por el Algarve" } });
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    const saved = storedDraftOf("user-1", AI_PLAN);
    expect(saved.values.title).toBe("Ruta por el Algarve");
    expect(saved.values.places).toHaveLength(1);
    expect(saved.step).toBe(1);
  });

  it("saves nothing for a form nobody touched", () => {
    renderPage();

    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(localStorage.getItem(itineraryDraftKey("user-1", AI_PLAN))).toBeNull();
  });

  it("keeps the unfinished plan untouched while the person decides", () => {
    storeDraft("user-1", AI_PLAN);
    renderPage();

    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS * 3); });

    expect(storedDraftOf("user-1", AI_PLAN).values.title).toBe("Ruta por Portugal");
  });

  // Regression-in-waiting: a Premium that ended must not cost the plan that was already written.
  it("does not throw the draft away when the account is no longer Premium", () => {
    mockMe = { id: "user-1", isPremium: false };
    storeDraft("user-1", AI_PLAN);
    renderPage();

    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS * 3); });

    expect(screen.getByText("premium-gate")).toBeInTheDocument();
    expect(storedDraftOf("user-1", AI_PLAN)).not.toBeNull();
  });
});

describe("CreateExperience while every tool is free", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockBillingEnabled = false;
    mockMe = { id: "user-1", isPremium: false };
  });
  afterEach(() => {
    mockBillingEnabled = true;
    jest.useRealTimers();
  });

  it("lets someone without Premium plan with the AI instead of stopping them at a wall", () => {
    renderPage();

    expect(screen.queryByText("premium-gate")).not.toBeInTheDocument();
    expect(screen.getByText("createExperience.heroInput")).toBeInTheDocument();
  });
});

describe("CreateExperience before the app settings arrive", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockAppConfigLoaded = false;
    mockMe = { id: "user-1", isPremium: false };
  });
  afterEach(() => {
    mockAppConfigLoaded = true;
    jest.useRealTimers();
  });

  it("shows neither the form nor the Premium wall until it is known whether plans exist", () => {
    renderPage();

    expect(screen.queryByText("premium-gate")).not.toBeInTheDocument();
    expect(screen.queryByText("createExperience.heroInput")).not.toBeInTheDocument();
  });
});

describe("CreateExperience: trips by van", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockMe = { id: "user-1", isPremium: true };
  });
  afterEach(() => jest.useRealTimers());

  const byVanBox = () => screen.getByRole("checkbox", { name: /tripByVan.question/ });

  // Regression-in-waiting: almost nobody would tick it, and the van filter in Explore would be empty.
  it("starts marked as by van for everyone, since the app is for van life", () => {
    renderPage();

    expect(byVanBox()).toBeChecked();
  });

  it("respects the answer of someone who says this trip was not by van", () => {
    renderPage();

    fireEvent.click(byVanBox());

    expect(byVanBox()).not.toBeChecked();
  });

  it("keeps the answer in the draft, so it is there when the plan is brought back", () => {
    storeDraft("user-1", AI_PLAN);
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    fireEvent.click(byVanBox());
    act(() => { jest.advanceTimersByTime(SAVE_PAUSE_MS); });

    expect(storedDraftOf("user-1", AI_PLAN).values.byVan).toBe(false);
  });

  it("brings back as by van a draft saved before it had the answer, as a new trip starts", () => {
    storeDraft("user-1", AI_PLAN);
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    expect(byVanBox()).toBeChecked();
  });
});

describe("CreateExperience: saving", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockMe = { id: "user-1", isPremium: true };
    createItinerary.mockReset().mockResolvedValue({ id: "new-trip" });
  });
  afterEach(() => jest.useRealTimers());

  it("creates the experience with its owner, its source and each moment with its note", async () => {
    storeDraft("user-1", AI_PLAN, { places: [{ ...STEP, personalNote: "Fuimos al amanecer" }] });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "createExperience.saveExperience" }));
    });

    const body = JSON.parse(createItinerary.mock.calls[0][0].get("itinerary"));
    expect(body).toEqual(expect.objectContaining({ userId: "user-1", source: "experience", title: "Ruta por Portugal", byVan: true }));
    expect(body.places).toEqual([expect.objectContaining({
      description: "Una playa\n\n✍️ Fuimos al amanecer",
      dayNumber: 1,
      infoPlace: { name: "Praia da Bordeira", label: "Praia da Bordeira", lat: 1, lon: 2 },
    })]);
  });

  // Regression: a trip planned with AI was always saved with a budget of 0.
  it("saves the budget the AI estimated, as the person leaves it", async () => {
    storeDraft("user-1", AI_PLAN, { budget: 846 });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));
    expect(screen.getByLabelText("createExperience.estimatedBudget")).toHaveValue(846);

    fireEvent.change(screen.getByLabelText("createExperience.estimatedBudget"), { target: { value: "900" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "createExperience.saveExperience" }));
    });

    expect(JSON.parse(createItinerary.mock.calls[0][0].get("itinerary")).budget).toBe(900);
  });

  // Regression: a budget past what the column holds made the save fail.
  it("does not let the budget go past what can be saved", () => {
    storeDraft("user-1", AI_PLAN, { budget: 846 });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    fireEvent.change(screen.getByLabelText("createExperience.estimatedBudget"), { target: { value: "1000000000" } });

    expect(screen.getByLabelText("createExperience.estimatedBudget")).toHaveValue(99999999);
  });

  // Regression: saving failed with "Something went wrong" and never said why.
  it("says why the trip could not be saved", async () => {
    createItinerary.mockRejectedValue(Object.assign(new Error("Bad request"), { apiMessage: "validation.tooLong" }));
    storeDraft("user-1", AI_PLAN);
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "createItinerary.draftContinue" }));

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "createExperience.saveExperience" }));
    });

    expect(toast.error).toHaveBeenCalledWith("validation.tooLong");
  });
});

// Regression: a failed answer counted as "billing off", so a free member filled in the whole form
// and only learnt at the end that it needs Premium.
describe("CreateExperience when the app settings could not be loaded", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-01T10:00:00Z"));
    localStorage.clear();
    mockDispatch.mockClear();
    mockBillingEnabled = false;
    mockAppConfigFailed = true;
    mockMe = { id: "user-1", isPremium: false };
  });
  afterEach(() => {
    mockBillingEnabled = true;
    mockAppConfigFailed = false;
    mockMe = { id: "user-1", isPremium: true };
    jest.useRealTimers();
  });

  it("asks to try again instead of guessing that it is free", () => {
    renderPage();

    expect(screen.queryByText("createExperience.heroInput")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "error-state" }));
    expect(mockDispatch).toHaveBeenCalledWith("load-app-config");
  });

  it("lets a Premium member in all the same", () => {
    mockMe = { id: "user-1", isPremium: true };

    renderPage();

    expect(screen.getByText("createExperience.heroInput")).toBeInTheDocument();
  });
});
