import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

jest.mock("react-redux", () => ({ useSelector: (selector) => selector(), useDispatch: () => jest.fn() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: Object.assign(jest.fn(), { error: jest.fn(), promise: jest.fn((promise) => promise) }) }));
jest.mock("../../../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "user-1" }) }));
jest.mock("../../../store/user/userInfoSelectors", () => ({ selectMe: () => ({ id: "user-1" }) }));
jest.mock("../../../store/user/userInfoActions", () => ({ setUserInfo: jest.fn(), loadMyUserInfo: jest.fn() }));
jest.mock("../../../services/itinerary", () => ({ getItineraryById: jest.fn(), updateItinerary: jest.fn() }));

// The sections are other tests' business: only the kind of vehicle is needed here, wired to the form like the real one.
jest.mock("../sectionsForm/VisibilityForm", () => ({ __esModule: true, default: () => require("react").createElement("p", null, "visibility section") }));
jest.mock("../sectionsForm/BasicInfoForm", () => {
  const React = require("react");
  const { useController } = require("react-hook-form");
  return {
    __esModule: true,
    default: function MockBasicInfoForm({ control }) {
      const { field } = useController({ control, name: "vehicleType" });
      return React.createElement(
        "select",
        { "aria-label": "vehicle", value: field.value ?? "", onChange: (event) => field.onChange(event.target.value || null) },
        ["", "camper_van", "car"].map((type) => React.createElement("option", { key: type, value: type }, type || "none")),
      );
    },
  };
});
jest.mock("../sectionsForm/BudgetForm", () => ({ __esModule: true, default: () => null }));
jest.mock("../sectionsForm/DatesForm", () => ({ __esModule: true, default: () => null }));
jest.mock("../sectionsForm/GalleryUpload", () => ({ __esModule: true, default: () => null }));
jest.mock("../sectionsForm/ImageUpload", () => ({
  __esModule: true,
  default: ({ onUpload }) => require("react").createElement("button", { type: "button", onClick: () => onUpload(null) }, "itineraryForm.removePhoto"),
}));
jest.mock("../sectionsForm/PlacesForm", () => ({
  __esModule: true,
  default: ({ append }) => require("react").createElement("button", {
    type: "button",
    onClick: () => append({ infoPlace: { name: "Sagres", label: "Sagres, Portugal", coordinates: { lat: 37, lon: -8.9 } }, dayNumber: 1, category: "beach" }),
  }, "add a place"),
}));
jest.mock("../sectionsForm/TravellersForm", () => ({ __esModule: true, default: () => null }));

import { getItineraryById, updateItinerary } from "../../../services/itinerary";
import toast from "react-hot-toast";
import EditItinerary from "./EditItinerary";

const TRIP = {
  id: "t1", userId: "user-1", title: "Algarve", description: "", photoUrl: "",
  location: { name: "Faro", label: "Faro, Portugal", lat: 37, lon: -8 },
  startDate: "2026-10-02T00:00:00.000Z", endDate: "2026-10-04T00:00:00.000Z",
  budget: 500, currency: "EUR", numberOfPeople: 2, category: "adventure", isPublic: false, places: [], images: [],
};

const TripPage = () => {
  const { state } = useLocation();
  return <p>{state?.justPublished ? "the trip page, offering to publish" : "the trip page"}</p>;
};

const renderPage = (trip, path = "/itinerary/edit/t1") => {
  getItineraryById.mockResolvedValue(trip);
  updateItinerary.mockResolvedValue({});
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/itinerary/edit/:id" element={<EditItinerary />} />
        <Route path="/itinerary/:id" element={<TripPage />} />
      </Routes>
    </MemoryRouter>
  );
};

const savedBody = () => JSON.parse(updateItinerary.mock.calls[0][1].get("itinerary"));

// Saving is not destructive and the form can be left unchanged: one tap saves, with no "are you sure" in between.
const save = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "common.saveChanges" }));
  await waitFor(() => expect(updateItinerary).toHaveBeenCalled());
};

describe("EditItinerary: kind of vehicle", () => {
  beforeEach(() => jest.clearAllMocks());

  it("shows the vehicle the trip was saved with", async () => {
    renderPage({ ...TRIP, vehicleType: "car" });

    await waitFor(() => expect(screen.getByRole("combobox", { name: "vehicle" })).toHaveValue("car"));
  });

  // Regression-in-waiting: the API saves what it is sent, so leaving it out would clear it on every save.
  it("sends the vehicle it was loaded with when the trip is saved without touching it", async () => {
    renderPage({ ...TRIP, vehicleType: "car" });
    await waitFor(() => expect(screen.getByRole("combobox", { name: "vehicle" })).toHaveValue("car"));

    await save();

    expect(savedBody().vehicleType).toBe("car");
  });

  it("sends no vehicle once it is taken off", async () => {
    renderPage({ ...TRIP, vehicleType: "camper_van" });
    await waitFor(() => expect(screen.getByRole("combobox", { name: "vehicle" })).toHaveValue("camper_van"));

    fireEvent.change(screen.getByRole("combobox", { name: "vehicle" }), { target: { value: "" } });
    await save();

    expect(savedBody().vehicleType).toBeNull();
  });
});

// Regression: editing a trip ended on the profile, while editing an AI-planned one ended on the trip itself.
describe("EditItinerary: after saving", () => {
  beforeEach(() => jest.clearAllMocks());

  it("shows the trip that was just edited, not the profile", async () => {
    renderPage(TRIP);

    await save();

    expect(await screen.findByText("the trip page")).toBeInTheDocument();
  });

  // Regression-in-waiting: a private trip without places could not be published; once it has them, it can in one tap.
  it("offers to publish a private trip that just got its first places", async () => {
    renderPage(TRIP);

    fireEvent.click(await screen.findByRole("button", { name: "add a place" }));
    await save();

    expect(await screen.findByText("the trip page, offering to publish")).toBeInTheDocument();
  });

  it("does not offer it again when the trip already had places", async () => {
    renderPage({ ...TRIP, places: [{ id: "0b8f3c1e-2a4d-4e6f-9a1b-3c5d7e9f1a2b", name: "Faro", label: "Faro", latitude: 37, longitude: -8, dayNumber: 1, category: "beach" }] });

    await save();

    expect(await screen.findByText("the trip page")).toBeInTheDocument();
  });
});

// Regression: a trip the API refused (a step with a category it does not have) only said "Something went wrong".
describe("EditItinerary: when saving fails", () => {
  beforeEach(() => jest.clearAllMocks());

  it("says what the API refused, in the person's language", async () => {
    renderPage(TRIP);

    await save();

    const { error: failureMessage } = toast.promise.mock.calls[0][1];
    expect(failureMessage({ apiMessage: "validation.chooseCategory" })).toBe("validation.chooseCategory");
    expect(failureMessage(new Error("Internal Server Error"))).toBe("errors.somethingWrong");
  });
});

describe("EditItinerary: the cover photo", () => {
  beforeEach(() => jest.clearAllMocks());

  const WITH_PHOTO = { ...TRIP, photoUrl: "https://res.cloudinary.com/demo/cover.jpg", hasPhoto: true };

  // Regression: "Remove" only cleared the form; saved, the trip kept its photo.
  it("asks to remove the cover when the person removed it", async () => {
    renderPage(WITH_PHOTO);

    fireEvent.click(await screen.findByRole("button", { name: "itineraryForm.removePhoto" }));
    await save();

    expect(savedBody().removePhoto).toBe(true);
  });

  it("leaves the cover as it is when the person did not touch it", async () => {
    renderPage(WITH_PHOTO);

    await save();

    expect(savedBody().removePhoto).toBeUndefined();
  });
});

describe("EditItinerary: the way to each part", () => {
  beforeEach(() => jest.clearAllMocks());

  // Regression: one long form, with nothing to jump past many places to the budget or who sees it.
  it("takes the person to the part chosen in the index", async () => {
    const scrollIntoView = jest.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoView;
    renderPage(TRIP);

    const index = await screen.findByRole("navigation", { name: "itinerary.editSections.label" });
    fireEvent.click(within(index).getByRole("button", { name: "itinerary.editSections.visibility" }));

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toContainElement(screen.getByText("visibility section"));
    expect(document.activeElement).toBe(scrollIntoView.mock.contexts[0]);
    delete window.HTMLElement.prototype.scrollIntoView;
  });

  // "Add places" from a trip without any lands on the places, not at the top of a long form.
  it("opens on the part named in the address", async () => {
    const scrollIntoView = jest.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoView;
    renderPage(TRIP, "/itinerary/edit/t1#edit-places");

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    expect(scrollIntoView.mock.contexts[0]).toContainElement(screen.getByRole("button", { name: "add a place" }));
    delete window.HTMLElement.prototype.scrollIntoView;
  });
});

// Regression: leaving the edit of a trip, with or without discarding changes, always ended on the profile.
describe("EditItinerary: leaving without saving", () => {
  beforeEach(() => jest.clearAllMocks());

  const renderFromTripPage = () => {
    getItineraryById.mockResolvedValue(TRIP);
    render(
      <MemoryRouter initialEntries={["/itinerary/t1", "/itinerary/edit/t1"]} initialIndex={1}>
        <Routes>
          <Route path="/itinerary/edit/:id" element={<EditItinerary />} />
          <Route path="/itinerary/:id" element={<p>the trip page</p>} />
          <Route path="/profile/:id" element={<p>the profile</p>} />
        </Routes>
      </MemoryRouter>
    );
  };

  it("goes back to the page the person came from when nothing was changed", async () => {
    renderFromTripPage();

    fireEvent.click(await screen.findByRole("button", { name: "common.cancel" }));

    expect(await screen.findByText("the trip page")).toBeInTheDocument();
  });

  it("goes back to the page the person came from after discarding the changes", async () => {
    renderFromTripPage();
    fireEvent.change(await screen.findByLabelText("vehicle"), { target: { value: "car" } });

    fireEvent.click(screen.getByRole("button", { name: "common.cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "common.discard" }));

    expect(await screen.findByText("the trip page")).toBeInTheDocument();
  });
});

// Regression: a trip of 4 days cut down to 2 was saved without a word, with four days of route.
describe("EditItinerary: stops after the last date", () => {
  const stop = (name, dayNumber) => ({ id: `8a6e0804-2bd0-4672-b79d-d97027f907${name}`, name, label: name, description: "", latitude: "43.3", longitude: "-5.8", category: "beach", dayNumber });

  beforeEach(() => jest.clearAllMocks());

  it("asks before saving, and saves once it is meant", async () => {
    renderPage({ ...TRIP, places: [stop("1a", 1), stop("2b", 5)] });

    fireEvent.click(await screen.findByRole("button", { name: "common.saveChanges" }));
    expect(await screen.findByText("itineraryForm.stopsAfterEndTitle")).toBeInTheDocument();
    expect(updateItinerary).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "itineraryForm.saveAnyway" }));

    await waitFor(() => expect(updateItinerary).toHaveBeenCalledTimes(1));
  });

  it("saves straight away when every stop is within the dates", async () => {
    renderPage({ ...TRIP, places: [stop("1a", 1), stop("2b", 3)] });

    await save();

    expect(screen.queryByText("itineraryForm.stopsAfterEndTitle")).not.toBeInTheDocument();
  });
});

describe("EditItinerary: saving", () => {
  beforeEach(() => jest.clearAllMocks());

  // Regression: a second tap while it was being saved sent it again, new photos included.
  it("cannot be saved again while it is being saved", async () => {
    renderPage(TRIP);
    updateItinerary.mockReturnValue(new Promise(() => {}));

    await save();

    const button = screen.getByRole("button", { name: "common.saveChanges" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(updateItinerary).toHaveBeenCalledTimes(1);
  });
});

describe("EditItinerary when the trip does not load", () => {
  const renderEdit = () => render(
    <MemoryRouter initialEntries={["/itinerary/edit/trip-1"]}>
      <Routes>
        <Route path="/itinerary/edit/:id" element={<EditItinerary />} />
        <Route path="/profile/:id" element={<p>the profile</p>} />
      </Routes>
    </MemoryRouter>
  );

  // Regression: it threw the person out to their profile, with no way to try again.
  it("stays on the page and loads it on retry", async () => {
    getItineraryById.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(TRIP);
    renderEdit();

    fireEvent.click(await screen.findByRole("button", { name: "common.retry" }));

    expect(await screen.findByLabelText("vehicle")).toBeInTheDocument();
    expect(screen.queryByText("the profile")).not.toBeInTheDocument();
  });

  it("does not offer to try again with a trip that is gone", async () => {
    getItineraryById.mockRejectedValueOnce(Object.assign(new Error("gone"), { status: 404 }));
    renderEdit();

    expect(await screen.findByText("errors.itineraryNotFoundOrPrivate")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "common.retry" })).not.toBeInTheDocument();
  });
});
