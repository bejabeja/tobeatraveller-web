import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

let mockIsAuthenticated = false;
jest.mock("react-redux", () => ({ useSelector: (selector) => selector(), useDispatch: () => jest.fn() }));
jest.mock("../../../store/auth/authSelectors", () => ({ selectIsAuthenticated: () => mockIsAuthenticated, selectAuthUser: () => (mockIsAuthenticated ? { id: "u1" } : null) }));
jest.mock("../../../store/user/userInfoActions", () => ({ setUserInfoItineraries: jest.fn() }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, vars) => (vars ? `${key}:${JSON.stringify(vars)}` : key), i18n: { language: "es", resolvedLanguage: "es" } }),
}));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock("../../../services/itinerary", () => ({
  getItineraryById: jest.fn(), cloneItinerary: jest.fn(), createItinerary: jest.fn(), updateItinerary: jest.fn(),
}));
jest.mock("../../../utils/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("../../../utils/visitCount", () => ({ countCopiedTripSaved: jest.fn() }));
jest.mock("../create/plan/StopsMap", () => () => null);
jest.mock("../../../hooks/useGeocodeSearch", () => ({ useGeocodeSearch: () => ({ searchPOIs: () => Promise.resolve([]) }) }));

import toast from "react-hot-toast";
import { cloneItinerary, createItinerary, getItineraryById, updateItinerary } from "../../../services/itinerary";
import { draftOfTrip, readCopiedTrip, saveCopiedTrip } from "../../../utils/copiedTripStorage";
import { clearAllItineraryDrafts } from "../../../utils/itineraryDraftStorage";
import { rememberTripToSave } from "../../../utils/pendingTripSave";
import TripDraft from "./TripDraft";

const ROUTE = {
  id: "r1", userId: "u9", title: "Asturias en furgo", tripTotalDays: 2, startDate: "2026-05-01T00:00:00.000Z", budget: "600.00", currency: "EUR",
  numberOfPeople: 2, category: null, vehicleType: "camper_van", source: "itinerary",
  location: { name: "Asturias", label: "Asturias, España", lat: "43.3", lon: "-5.8" },
  places: [
    { name: "Oviedo", label: "Oviedo", dayNumber: 1, category: "city", latitude: "43.3", longitude: "-5.8" },
    { name: "Luarca", label: "Luarca", dayNumber: 2, category: null, description: null, latitude: "43.5", longitude: "-6.5" },
  ],
};

const renderDraft = () => render(
  <MemoryRouter initialEntries={["/itinerary/r1/draft"]}>
    <Routes>
      <Route path="/itinerary/:id/draft" element={<TripDraft />} />
      <Route path="/itinerary/:id" element={<p>a trip page</p>} />
    </Routes>
  </MemoryRouter>
);
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const rename = (title) => {
  press("tripDraft.changeName");
  fireEvent.change(screen.getByRole("textbox", { name: /tripDraft.name/ }), { target: { value: title } });
  press("planTrip.stopDone");
};
const sentIn = (service) => JSON.parse(service.mock.calls.at(-1).at(-1).get("itinerary"));
const waitForDetailToClose = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

beforeEach(() => {
  jest.resetAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  mockIsAuthenticated = false;
  saveCopiedTrip("r1", draftOfTrip(ROUTE, "tobeatraveller_espana"));
  getItineraryById.mockResolvedValue(ROUTE);
  cloneItinerary.mockResolvedValue({ id: "copy-1", location: ROUTE.location });
  updateItinerary.mockResolvedValue({});
  createItinerary.mockResolvedValue({ id: "new-1" });
});

it("opens the route when there is no copy of it here", () => {
  localStorage.clear();

  renderDraft();

  expect(screen.getByText("a trip page")).toBeInTheDocument();
});

it("keeps what is changed without an account", async () => {
  const { unmount } = renderDraft();
  rename("Mi Asturias");
  await waitForDetailToClose();
  press("itineraryForm.addDay:{\"day\":3}");
  unmount();

  expect(readCopiedTrip("r1")).toMatchObject({ days: [1, 2, 3], values: { title: "Mi Asturias" } });
});

// Regression: leaving the page after signing out wrote it again on a device that may be shared.
it("is not brought back once signing out has taken it off the browser", async () => {
  const { unmount } = renderDraft();
  rename("Mi Asturias");
  await waitForDetailToClose();
  clearAllItineraryDrafts();

  unmount();

  expect(readCopiedTrip("r1")).toBeNull();
});

it("does not offer the AI, which needs an account", () => {
  renderDraft();

  expect(screen.queryByText("planTrip.fillWithAI")).not.toBeInTheDocument();
});

it("asks for an account only when saving, and comes back to the draft", async () => {
  renderDraft();

  press("tripDraft.save");

  const sheet = await screen.findByRole("dialog", { name: "tripDraft.joinTitle" });
  expect(within(sheet).getByRole("link", { name: "auth.continueWithGoogle" })).toHaveAttribute("href", expect.stringContaining(encodeURIComponent("/itinerary/r1/draft")));
  expect(cloneItinerary).not.toHaveBeenCalled();
});

it("shows the name to put right instead of asking for an account", async () => {
  renderDraft();
  press("tripDraft.changeName");
  fireEvent.change(screen.getByRole("textbox", { name: /tripDraft.name/ }), { target: { value: "" } });
  press("planTrip.stopDone");

  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(screen.getByRole("dialog", { name: "tripDraft.changeName" })).toBeInTheDocument();
});

it("throws the draft away and goes back to the route", () => {
  renderDraft();

  press("tripDraft.discard");
  fireEvent.click(document.querySelector(".modal__btn-confirm"));

  expect(screen.getByText("a trip page")).toBeInTheDocument();
  expect(readCopiedTrip("r1")).toBeNull();
});

describe("back with an account", () => {
  beforeEach(() => { mockIsAuthenticated = true; });

  const saveChanged = (title = "Mi Asturias") => {
    const draft = draftOfTrip(ROUTE);
    saveCopiedTrip("r1", { ...draft, values: { ...draft.values, title, isChanged: true } });
  };

  it("saves it by itself, with the changes, and leaves nothing here", async () => {
    saveChanged();
    rememberTripToSave("r1");

    renderDraft();

    expect(await screen.findByText("a trip page")).toBeInTheDocument();
    expect(cloneItinerary).toHaveBeenCalledTimes(1);
    expect(updateItinerary).toHaveBeenCalledWith("copy-1", expect.any(FormData));
    expect(sentIn(updateItinerary)).toMatchObject({ title: "Mi Asturias", budget: 600, startDate: "2026-05-01", endDate: "2026-05-02", numberOfPeople: 2 });
    expect(readCopiedTrip("r1")).toBeNull();
  });

  // Regression: a route read in another language sent its place translated, and lost its cover photo.
  it("keeps the place as the copy has it, not as it was read here", async () => {
    saveChanged();
    cloneItinerary.mockResolvedValue({ id: "copy-1", location: { ...ROUTE.location, label: "Asturias, Spain" } });
    renderDraft();

    press("tripDraft.save");

    await waitFor(() => expect(updateItinerary).toHaveBeenCalled());
    expect(sentIn(updateItinerary).location.label).toBe("Asturias, Spain");
  });

  it("only copies the route when nothing was changed", async () => {
    renderDraft();

    press("tripDraft.save");

    expect(await screen.findByText("a trip page")).toBeInTheDocument();
    expect(updateItinerary).not.toHaveBeenCalled();
  });

  it("does not touch the copy they already had until they say so", async () => {
    saveChanged();
    getItineraryById.mockResolvedValue({ ...ROUTE, savedTripId: "copy-0" });
    cloneItinerary.mockResolvedValue({ id: "copy-0" });
    renderDraft();

    press("tripDraft.save");

    expect(await screen.findByRole("dialog", { name: "tripDraft.alreadySavedTitle" })).toBeInTheDocument();
    expect(updateItinerary).not.toHaveBeenCalled();

    press("tripDraft.replaceSaved");
    await waitFor(() => expect(updateItinerary).toHaveBeenCalledWith("copy-0", expect.any(FormData)));
  });

  // Regression: the copy they already had could be public, and was made private.
  it("leaves who can see it as it was", async () => {
    saveChanged();
    renderDraft();

    press("tripDraft.save");

    await waitFor(() => expect(updateItinerary).toHaveBeenCalled());
    expect(sentIn(updateItinerary)).not.toHaveProperty("isPublic");
  });

  describe("when the route turns out to be their own", () => {
    beforeEach(() => getItineraryById.mockResolvedValue({ ...ROUTE, userId: "u1" }));

    // Regression: whoever copied their own trip while signed out ended up with it twice.
    it("opens it, without a second one", async () => {
      renderDraft();

      press("tripDraft.save");

      expect(await screen.findByText("a trip page")).toBeInTheDocument();
      expect(cloneItinerary).not.toHaveBeenCalled();
      expect(updateItinerary).not.toHaveBeenCalled();
    });

    it("asks before changing it", async () => {
      saveChanged();
      renderDraft();

      press("tripDraft.save");
      await screen.findByRole("dialog", { name: "tripDraft.alreadySavedTitle" });
      expect(updateItinerary).not.toHaveBeenCalled();
      press("tripDraft.replaceSaved");

      await waitFor(() => expect(updateItinerary).toHaveBeenCalledWith("r1", expect.any(FormData)));
      expect(cloneItinerary).not.toHaveBeenCalled();
    });
  });

  // Regression: the API takes at most 30 days in that field, meant for trips without dates.
  it("does not say how long a trip with dates lasts, which its dates already do", async () => {
    saveChanged();
    renderDraft();

    press("tripDraft.save");

    await waitFor(() => expect(updateItinerary).toHaveBeenCalled());
    expect(sentIn(updateItinerary)).not.toHaveProperty("totalDays");
  });

  it("goes on with the copy it had made when the first try fails halfway", async () => {
    saveChanged();
    updateItinerary.mockRejectedValueOnce(new Error("offline"));
    renderDraft();

    press("tripDraft.save");
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(readCopiedTrip("r1")).not.toBeNull();
    press("tripDraft.save");

    expect(await screen.findByText("a trip page")).toBeInTheDocument();
    expect(cloneItinerary).toHaveBeenCalledTimes(1);
  });

  it("saves it as a trip of their own when the route is no longer there", async () => {
    getItineraryById.mockRejectedValue(Object.assign(new Error("gone"), { status: 404 }));
    renderDraft();

    press("tripDraft.save");

    expect(await screen.findByText("a trip page")).toBeInTheDocument();
    expect(sentIn(createItinerary)).toMatchObject({ title: "Asturias en furgo", isPublic: false });
  });
});
