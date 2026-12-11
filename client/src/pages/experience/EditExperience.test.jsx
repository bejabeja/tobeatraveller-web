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

const byVanBox = () => screen.getByRole("checkbox", { name: /tripByVan.question/ });
const savedBody = () => JSON.parse(updateItinerary.mock.calls[0][1].get("itinerary"));
const save = async () => {
  fireEvent.click(screen.getByRole("button", { name: "createExperience.saveExperience" }));
  await waitFor(() => expect(updateItinerary).toHaveBeenCalled());
};

describe("EditExperience: trips by van", () => {
  beforeEach(() => jest.clearAllMocks());

  it("shows the trip as it was saved: by van", async () => {
    await renderPage({ ...TRIP, byVan: true });

    expect(byVanBox()).toBeChecked();
  });

  it("shows a trip saved before the van answer existed as not by van", async () => {
    await renderPage(TRIP);

    expect(byVanBox()).not.toBeChecked();
  });

  // Regression-in-waiting: leaving it out of the body would turn a trip into not-by-van on every save.
  it("sends the answer it was loaded with when the trip is saved without touching it", async () => {
    await renderPage({ ...TRIP, byVan: true });

    await save();

    expect(savedBody().byVan).toBe(true);
  });

  it("sends the new answer when it is changed", async () => {
    await renderPage({ ...TRIP, byVan: true });

    fireEvent.click(byVanBox());
    await save();

    expect(savedBody().byVan).toBe(false);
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
});

// The fake t writes the key and its values, so the automatic text is that, in Spanish here.
const AUTOMATIC_IN_SPANISH = 'createExperience.autoDescription:{"count":3,"destination":"Lisboa","lng":"es"}';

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

    expect(mockLoadLanguages).toHaveBeenCalledWith(["es", "en", "fr", "it", "de"]);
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
    expect(screen.getByText("✍️ Fuimos al amanecer")).toBeInTheDocument();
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
