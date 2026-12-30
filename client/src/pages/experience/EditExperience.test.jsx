const mockLoadLanguages = jest.fn(() => Promise.resolve());
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

jest.mock("react-redux", () => ({ useSelector: (selector) => selector(), useDispatch: () => jest.fn() }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, vars) => (vars ? `${key}:${JSON.stringify(vars)}` : key), i18n: { resolvedLanguage: "en", language: "en", loadLanguages: mockLoadLanguages } }),
}));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: Object.assign(jest.fn(), { error: jest.fn(), success: jest.fn() }) }));
jest.mock("../../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "user-1" }) }));
jest.mock("../../store/user/userInfoSelectors", () => ({ selectMe: () => ({ id: "user-1", isPremium: true }) }));
jest.mock("../../store/user/userInfoActions", () => ({ setUserInfo: jest.fn(), setUserInfoItineraries: jest.fn() }));
jest.mock("../../services/itineraries", () => ({ GENERATE_TIMEOUT_MESSAGE: "timeout", generateSmartItinerary: jest.fn() }));
jest.mock("../../services/itinerary", () => ({ getItineraryById: jest.fn(), updateItinerary: jest.fn() }));
jest.mock("../../hooks/useGeocodeSearch", () => ({ useGeocodeSearch: () => ({ searchDestinations: jest.fn(), reverseGeocode: jest.fn() }) }));
jest.mock("../../hooks/useCurrentLocation", () => ({
  useCurrentLocation: () => ({ getCurrentLocation: jest.fn(), getLocationIfPermitted: jest.fn(), loading: false }),
}));
jest.mock("../../utils/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("../../components/aiGenerationUpsell/AiGenerationUpsell", () => () => null);
jest.mock("../../components/modal/Modal", () => () => null);
jest.mock("../../components/form/UseCurrentLocationButton", () => () => null);
jest.mock("../itinerary/sectionsForm/ImageUpload", () => ({ onUpload }) =>
  require("react").createElement("button", { type: "button", onClick: () => onUpload(null) }, "itineraryForm.removePhoto"));
jest.mock("./ExperienceStartDate", () => () => null);

import { getItineraryById, updateItinerary } from "../../services/itinerary";
import { generateSmartItinerary } from "../../services/itineraries";
import toast from "react-hot-toast";
import EditExperience from "./EditExperience";

const TRIP = {
  id: "t1", userId: "user-1", title: "Ruta por Portugal", photoUrl: "", tripTotalDays: 3, startDate: null,
  category: "relax", numberOfPeople: 2, isPublic: false,
  location: { name: "Lisboa", label: "Lisboa, Portugal", lat: 38, lon: -9 },
  places: [{ id: "p1", name: "Praia da Bordeira", description: "Una playa", category: "beach", dayNumber: 1, orderIndex: 0, latitude: 1, longitude: 2 }],
};

const renderPage = async (trip) => {
  getItineraryById.mockResolvedValue(trip);
  updateItinerary.mockResolvedValue({});
  render(
    <MemoryRouter initialEntries={["/experience/edit/t1"]}>
      <Routes><Route path="/experience/edit/:id" element={<EditExperience />} /></Routes>
    </MemoryRouter>
  );
  await screen.findByRole("button", { name: "createExperience.saveExperience" });
};

const vehicleButton = (type) => screen.getByRole("button", { name: new RegExp(`vehicle.types.${type}`) });
const savedBody = () => JSON.parse(updateItinerary.mock.calls[0][1].get("itinerary"));
const save = async () => {
  fireEvent.click(screen.getByRole("button", { name: "createExperience.saveExperience" }));
  await waitFor(() => expect(updateItinerary).toHaveBeenCalled());
};

describe("EditExperience: kind of vehicle", () => {
  beforeEach(() => jest.clearAllMocks());

  it("shows the vehicle the trip was saved with", async () => {
    await renderPage({ ...TRIP, vehicleType: "car" });

    expect(vehicleButton("car")).toHaveAttribute("aria-pressed", "true");
  });

  // Regression-in-waiting: the API saves what it is sent, so leaving it out would clear it on every save.
  it("sends the vehicle it was loaded with when the trip is saved without touching it", async () => {
    await renderPage({ ...TRIP, vehicleType: "car" });

    await save();

    expect(savedBody().vehicleType).toBe("car");
  });

  it("sends the new vehicle when it is changed", async () => {
    await renderPage({ ...TRIP, vehicleType: "car" });

    fireEvent.click(vehicleButton("motorhome"));
    await save();

    expect(savedBody().vehicleType).toBe("motorhome");
  });
});

// Regression: every save of an experience set its budget back to 0.
describe("EditExperience: the budget", () => {
  beforeEach(() => jest.clearAllMocks());

  it("keeps the budget the trip was saved with", async () => {
    await renderPage({ ...TRIP, budget: "846.00" });

    await save();

    expect(savedBody().budget).toBe(846);
  });

  // Regression: a trip in pounds, such as a route copied and changed, was saved as so many euros.
  it("keeps its currency, and says which one it is", async () => {
    await renderPage({ ...TRIP, budget: "500.00", currency: "GBP" });
    expect(screen.getByLabelText("createExperience.estimatedBudget (£)")).toBeInTheDocument();

    await save();

    expect(savedBody()).toMatchObject({ budget: 500, currency: "GBP" });
  });
});

// The fake t writes the key and its values, so the automatic text is that, in Spanish here.
const AUTOMATIC_IN_SPANISH = 'createExperience.autoDescription:{"count":3,"destination":"Lisboa","lng":"es"}';

// Regression: a trip of 3 days could be saved with stops on day 7.
it("EditExperience: saves a trip at least as long as its last day with a stop", async () => {
  jest.clearAllMocks();
  await renderPage({ ...TRIP, places: [{ ...TRIP.places[0], dayNumber: 7 }] });

  await save();

  expect(savedBody().totalDays).toBe(7);
});

describe("EditExperience: the description", () => {
  beforeEach(() => jest.clearAllMocks());

  // Regression: saving an official route here replaced its description with "3-day trip to Lisboa".
  it("keeps a description someone wrote", async () => {
    await renderPage({ ...TRIP, description: "La costa vicentina en furgo, de playa en playa." });

    await save();

    expect(savedBody().description).toBe("La costa vicentina en furgo, de playa en playa.");
  });

  // Regression: a trip made in French had its automatic text kept, as the web had not loaded French.
  it("loads every language before telling an automatic description from a written one", async () => {
    await renderPage({ ...TRIP, description: AUTOMATIC_IN_SPANISH });

    expect(mockLoadLanguages).toHaveBeenCalledWith(["es", "ca", "en", "fr", "it", "de"]);
  });

  it("still opens the trip when a language cannot be loaded", async () => {
    mockLoadLanguages.mockRejectedValueOnce(new Error("offline"));

    await renderPage({ ...TRIP, description: "La costa vicentina en furgo." });

    expect(screen.getByRole("button", { name: "createExperience.saveExperience" })).toBeInTheDocument();
  });

  it("writes the automatic one again, so it follows the days and the destination", async () => {
    await renderPage({ ...TRIP, description: AUTOMATIC_IN_SPANISH });

    await save();

    expect(savedBody().description).toBe('createExperience.autoDescription:{"count":3,"destination":"Lisboa"}');
  });
});

describe("EditExperience: the moments of the plan", () => {
  beforeEach(() => jest.clearAllMocks());

  const PLACE_WITH_NOTE = { ...TRIP.places[0], description: "Una playa\n\n✍️ Fuimos al amanecer" };

  it("says it is loading while the trip arrives", () => {
    getItineraryById.mockReturnValue(new Promise(() => {}));
    render(
      <MemoryRouter initialEntries={["/experience/edit/t1"]}>
        <Routes><Route path="/experience/edit/:id" element={<EditExperience />} /></Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole("status", { name: "common.loading" })).toBeInTheDocument();
  });

  it("shows the personal note apart from the description it was saved in", async () => {
    await renderPage({ ...TRIP, places: [PLACE_WITH_NOTE] });

    expect(screen.getByText("Una playa")).toBeInTheDocument();
    expect(screen.getByText("Fuimos al amanecer")).toBeInTheDocument();
  });

  // Regression-in-waiting: losing the id would make the API replace each moment with a new one.
  it("saves each moment with its id and its note back in its description", async () => {
    await renderPage({ ...TRIP, places: [PLACE_WITH_NOTE] });

    await save();

    expect(savedBody().places).toEqual([expect.objectContaining({
      id: "p1",
      description: "Una playa\n\n✍️ Fuimos al amanecer",
      infoPlace: { name: "Praia da Bordeira", label: "Praia da Bordeira", lat: 1, lon: 2 },
    })]);
  });

  // Regression: editing a moment had no place to set, unlike creating one.
  it("lets a moment's place be searched when editing it", async () => {
    await renderPage(TRIP);

    fireEvent.click(screen.getByRole("button", { name: /Praia da Bordeira/ }));

    expect(screen.getByPlaceholderText("createExperience.locationPlaceholder")).toHaveValue("Praia da Bordeira");
  });

  it("offers no save to whoever does not own the trip", async () => {
    getItineraryById.mockResolvedValue({ ...TRIP, userId: "someone-else" });
    render(
      <MemoryRouter initialEntries={["/experience/edit/t1"]}>
        <Routes><Route path="/experience/edit/:id" element={<EditExperience />} /></Routes>
      </MemoryRouter>
    );

    await screen.findByText("createExperience.heroReview");
    expect(screen.queryByRole("button", { name: "createExperience.saveExperience" })).not.toBeInTheDocument();
  });
});

describe("EditExperience: a trip that cannot be saved", () => {
  beforeEach(() => jest.clearAllMocks());

  // Regression: the person read only "This value isn't valid", not which part of the trip to fix.
  it("says which part of the trip the API refused", async () => {
    await renderPage(TRIP);
    updateItinerary.mockRejectedValue(Object.assign(new Error("validation.invalid"), { status: 400, apiMessage: "validation.invalid", field: "location" }));

    fireEvent.click(screen.getByRole("button", { name: "createExperience.saveExperience" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("itineraryForm.destinationLabel: validation.invalid"));
  });
});

describe("EditExperience: the cover photo", () => {
  beforeEach(() => jest.clearAllMocks());

  const WITH_PHOTO = { ...TRIP, photoUrl: "https://res.cloudinary.com/demo/cover.jpg", hasPhoto: true };

  // Regression: "Remove" only cleared the form; saved, the trip kept its photo.
  it("asks to remove the cover when the person removed it", async () => {
    await renderPage(WITH_PHOTO);

    fireEvent.click(screen.getByRole("button", { name: "itineraryForm.removePhoto" }));
    await save();

    expect(savedBody().removePhoto).toBe(true);
  });

  it("leaves the cover as it is when the person did not touch it", async () => {
    await renderPage(WITH_PHOTO);

    await save();

    expect(savedBody().removePhoto).toBeUndefined();
  });
});

// Regression: a public experience could lose all its moments and be saved, for the API to turn it down.
describe("EditExperience: a public experience without moments", () => {
  beforeEach(() => jest.clearAllMocks());

  const PUBLIC_WITHOUT_MOMENTS = { ...TRIP, isPublic: true, places: [] };

  it("says it needs a moment to be published, instead of letting it be saved for nothing", async () => {
    await renderPage(PUBLIC_WITHOUT_MOMENTS);

    expect(screen.getByText("createExperience.publishNeedsMoment")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "createExperience.saveExperience" })).toBeDisabled();
  });

  it("can be kept private in one tap, and then saved", async () => {
    await renderPage(PUBLIC_WITHOUT_MOMENTS);

    fireEvent.click(screen.getByRole("button", { name: "createExperience.keepPrivate" }));
    await save();

    expect(savedBody().isPublic).toBe(false);
    expect(screen.queryByText("createExperience.publishNeedsMoment")).not.toBeInTheDocument();
  });
});

describe("EditExperience: planning it with AI", () => {
  afterEach(() => jest.clearAllMocks());

  // Regression: the wait of about 20 seconds only changed the button, and looked stuck.
  it("says in view that the plan is being made and how long it takes, while it is", async () => {
    generateSmartItinerary.mockReturnValue(new Promise(() => {}));
    await renderPage({ ...TRIP, places: [] });
    fireEvent.click(screen.getByRole("button", { name: /createExperience.editBtn/ }));

    fireEvent.click(screen.getByRole("button", { name: /createExperience.buildExperience/ }));

    expect(await screen.findByRole("status")).toHaveTextContent("createExperience.generatingNotice");
  });
});

describe("EditExperience: when the trip does not load", () => {
  // Regression: it threw the person out to their profile, with no way to try again.
  it("stays on the page and loads it on retry", async () => {
    getItineraryById.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(TRIP);
    render(
      <MemoryRouter initialEntries={["/experience/edit/t1"]}>
        <Routes><Route path="/experience/edit/:id" element={<EditExperience />} /></Routes>
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole("button", { name: "common.retry" }));

    expect(await screen.findByRole("button", { name: "createExperience.saveExperience" })).toBeInTheDocument();
  });
});
