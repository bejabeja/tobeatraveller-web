import { useEffect, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, vars) => (vars?.day ? `${key}:${vars.day}` : key), i18n: { language: "es-ES" } }),
}));
jest.mock("../../../components/form/AutocompletePlaceInput", () => {
  const { useController } = jest.requireActual("react-hook-form");
  return function MockAutocompletePlaceInput({ name, control, onPlaceChosen }) {
    const { field } = useController({ name, control });
    return (
      <>
        <input aria-label={name} value={field.value?.name ?? ""} onChange={(event) => field.onChange({ name: event.target.value })} />
        <button type="button" onClick={() => onPlaceChosen?.({ name: "Playa de Torimbia", suggestedCategory: "beach" })}>pick from the map</button>
      </>
    );
  };
});
jest.mock("../../../components/aiGenerationUpsell/AiGenerationUpsell", () => () => null);
jest.mock("../../../components/modal/Modal", () => ({ isOpen, title, description, confirmText, onConfirm, children }) => (isOpen ? (
  <div role="dialog" aria-label={title}>
    <p>{description}</p>
    <button type="button" onClick={onConfirm}>{confirmText}</button>
    {children}
  </div>
) : null));
jest.mock("../../../utils/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("../../../services/itineraries", () => ({ generateSmartItinerary: jest.fn(), GENERATE_TIMEOUT_MESSAGE: "timeout" }));

import PlacesForm from "./PlacesForm";
import { generateSmartItinerary } from "../../../services/itineraries";

const place = (name, dayNumber) => ({ description: "", category: "other", dayNumber, infoPlace: { name, label: name } });

const LONG_TRIP = [
  place("Sagrada Família", 1), place("Casa Batlló", 1),
  place("Park Güell", 2), place("Montjuïc", 2), place("Born", 2), place("Barceloneta", 2),
  place("Tibidabo", 3),
];

// Like the edit page: the form mounts empty, and once the trip loads its
// places arrive first and its days a render later.
const TripForm = ({ places, days, errors = {}, onEstimatedBudget }) => {
  const { control, reset } = useForm({ defaultValues: { places: [] } });
  const { fields, append, remove, replace, move } = useFieldArray({ control, name: "places" });
  const [tripDays, setTripDays] = useState([1]);
  useEffect(() => {
    reset({ places });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- the trip arrives once, like on the edit page
  useEffect(() => {
    if (fields.length > 0) setTripDays(days);
  }, [fields.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps -- its days a render after its places, like on the edit page
  return (
    <PlacesForm
      control={control} errors={errors} fields={fields}
      append={append} remove={remove} replace={replace} move={move}
      destination={{ name: "Barcelona" }} days={tripDays} setDays={setTripDays}
      isPublic={false} tripDays={tripDays.length}
      onEstimatedBudget={onEstimatedBudget}
    />
  );
};

// Like the edit page: the form only appears once the trip has loaded.
let writtenPlaces;
const LoadedTripForm = ({ places, days, ...planWithAI }) => {
  const { control, getValues } = useForm({ defaultValues: { places } });
  writtenPlaces = () => getValues("places");
  const { fields, append, remove, replace, move } = useFieldArray({ control, name: "places" });
  const [tripDays, setTripDays] = useState(days);
  return (
    <PlacesForm
      control={control} errors={{}} fields={fields}
      append={append} remove={remove} replace={replace} move={move}
      destination={{ name: "Barcelona" }} days={tripDays} setDays={setTripDays}
      isPublic={false} tripDays={tripDays.length}
      {...planWithAI}
    />
  );
};

const openAIPanel = () => fireEvent.click(screen.getByRole("button", { name: "planTrip.fillWithAI" }));

const dayToggle = (day) => screen.getByRole("button", { name: new RegExp(`^itineraryForm.dayTitle:${day}\\b`) });

// The places of the days shown, folded in one line or open to be edited.
const placesShown = () => [...document.querySelectorAll("[id^='place-card-']")];

describe("PlacesForm days", () => {
  it("opens a long trip with every day folded but the first, naming what each one has", () => {
    render(<TripForm places={LONG_TRIP} days={[1, 2, 3]} />);

    expect(dayToggle(1)).toHaveAttribute("aria-expanded", "true");
    expect(dayToggle(2)).toHaveAttribute("aria-expanded", "false");
    expect(dayToggle(3)).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("Park Güell · Montjuïc · Born itineraryForm.dayMorePlaces")).toBeInTheDocument();
    expect(placesShown()).toHaveLength(2);
  });

  // Regression: the edit page shows the form once the trip has loaded, so
  // its places never "arrived" and every day stayed open.
  it("folds a long trip that is already there when the form appears", () => {
    render(<LoadedTripForm places={LONG_TRIP} days={[1, 2, 3]} />);

    expect(dayToggle(1)).toHaveAttribute("aria-expanded", "true");
    expect(dayToggle(2)).toHaveAttribute("aria-expanded", "false");
  });

  it("unfolds a day when its title is clicked", () => {
    render(<TripForm places={LONG_TRIP} days={[1, 2, 3]} />);

    fireEvent.click(dayToggle(2));

    expect(dayToggle(2)).toHaveAttribute("aria-expanded", "true");
    expect(placesShown()).toHaveLength(6);
  });

  it("folds and unfolds every day at once", () => {
    render(<TripForm places={LONG_TRIP} days={[1, 2, 3]} />);

    fireEvent.click(screen.getByRole("button", { name: "itineraryForm.foldAllDays" }));
    expect(placesShown()).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "itineraryForm.unfoldAllDays" }));
    expect(placesShown()).toHaveLength(LONG_TRIP.length);
  });

  it("keeps open a day with a place still to fix", () => {
    const errors = { places: { 3: { infoPlace: { message: "validation.required" } } } };

    render(<TripForm places={LONG_TRIP} days={[1, 2, 3]} errors={errors} />);

    expect(dayToggle(2)).toHaveAttribute("aria-expanded", "true");
  });

  it("leaves a short trip open", () => {
    render(<TripForm places={[place("Sagrada Família", 1), place("Park Güell", 2)]} days={[1, 2]} />);

    expect(dayToggle(2)).toHaveAttribute("aria-expanded", "true");
  });

  // Regression: adding a place to an earlier day focused the last place of
  // the whole trip, in another day.
  it("puts the cursor on the new place, in the day it was added to", () => {
    const places = [place("Sagrada Família", 1), place("Park Güell", 2), place("Montjuïc", 2)];
    render(<TripForm places={places} days={[1, 2]} />);

    fireEvent.click(screen.getByRole("button", { name: "itineraryForm.addPlaceToDay:1" }));

    expect(document.getElementById("day-places-1")).toContainElement(document.activeElement);
    expect(document.activeElement).toHaveAttribute("aria-label", "places.3.infoPlace");
  });
});

describe("PlacesForm adding to a day", () => {
  const names = () => screen.getAllByLabelText(/places\.\d+\.infoPlace/).map((input) => input.getAttribute("aria-label"));

  it("puts a new stop before the place to sleep, which stays the end of the day", () => {
    render(<LoadedTripForm places={[place("Oviedo", 1), { ...place("Camping Cudillero", 1), category: "camping" }]} days={[1]} />);

    fireEvent.click(screen.getByRole("button", { name: /itineraryForm.addPlaceToDay/ }));

    expect(names()).toEqual(["places.1.infoPlace"]);
  });

  it("adds a place to sleep as such, and offers no second one for the same night", () => {
    render(<LoadedTripForm places={[place("Oviedo", 1)]} days={[1]} />);

    fireEvent.click(screen.getByRole("button", { name: /planTrip.addNightToDay/ }));

    expect(screen.getByRole("button", { name: /itineraryForm.placeType/ })).toHaveTextContent("placeCategories.camping");
    expect(screen.queryByRole("button", { name: /planTrip.addNightToDay/ })).not.toBeInTheDocument();
  });
});

describe("PlacesForm opened on one place", () => {
  it("takes the person to the place they came to change", () => {
    Element.prototype.scrollIntoView = jest.fn();
    render(<LoadedTripForm places={[place("Oviedo", 1), place("Luarca", 2)]} days={[1, 2]} openPlaceIndex={1} />);

    expect(document.getElementById("place-card-1")).toContainElement(document.activeElement);
  });
});

describe("PlacesForm generating with AI", () => {
  beforeEach(() => jest.clearAllMocks());

  // Regression: asking the AI with places already in the plan threw them away for a whole new route.
  it("keeps the places already in the plan and asks the AI only for the rest", async () => {
    generateSmartItinerary.mockResolvedValue({ places: [
      { title: "Montjuïc", dayNumber: 1, category: "nature", latitude: 41.36, longitude: 2.16 },
      { title: "Sagrada Família", dayNumber: 2, category: "culture", latitude: 41.4, longitude: 2.17 },
    ] });
    render(<LoadedTripForm places={[place("Sagrada Família", 1)]} days={[1, 2]} />);
    openAIPanel();

    fireEvent.click(screen.getByRole("button", { name: /itineraryForm.generateWithAI/ }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "itineraryForm.completeRoute" })); });

    expect(generateSmartItinerary).toHaveBeenCalledWith(expect.objectContaining({ keepPlaces: [{ name: "Sagrada Família", dayNumber: 1 }] }));
    expect(screen.getByRole("button", { name: /Sagrada Família/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Montjuïc/ })).toBeInTheDocument();
  });

  it("starts the route from nothing when the person asks for it", async () => {
    generateSmartItinerary.mockResolvedValue({ places: [{ title: "Montjuïc", dayNumber: 1, latitude: 41.36, longitude: 2.16 }] });
    render(<LoadedTripForm places={[place("Sagrada Família", 1)]} days={[1]} />);
    openAIPanel();

    fireEvent.click(screen.getByRole("button", { name: /itineraryForm.generateWithAI/ }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "itineraryForm.startRouteOver" })); });

    expect(generateSmartItinerary).toHaveBeenCalledWith(expect.not.objectContaining({ keepPlaces: expect.anything() }));
    expect(screen.getByRole("button", { name: /Montjuïc/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sagrada Família/ })).not.toBeInTheDocument();
  });

  it("does not make a route on its own when the person arrives step by step", () => {
    render(<LoadedTripForm places={[]} days={[1]} />);

    expect(generateSmartItinerary).not.toHaveBeenCalled();
  });

  // Regression: with the web in Spanish the generated route came back in English.
  it("asks for the route in the language of the web", () => {
    generateSmartItinerary.mockReturnValue(new Promise(() => {}));
    render(<TripForm places={[]} days={[1]} />);
    openAIPanel();

    fireEvent.click(screen.getByRole("button", { name: /itineraryForm.generateWithAI/ }));

    expect(generateSmartItinerary).toHaveBeenCalledWith(expect.objectContaining({ language: "es-ES" }));
  });

  // Regression: the route takes about 20 seconds and only the text of the button changed, so it
  // looked stuck.
  it("says in view that the route is being made and how long it takes, while it is", () => {
    generateSmartItinerary.mockReturnValue(new Promise(() => {}));
    render(<TripForm places={[]} days={[1]} />);
    openAIPanel();

    fireEvent.click(screen.getByRole("button", { name: /itineraryForm.generateWithAI/ }));

    expect(screen.getByRole("status")).toHaveTextContent("itineraryForm.generatingNotice");
  });

  // Planning with AI had a form of its own to say what the route was for; it is now this step.
  it("tells the AI what the person wants from the route", () => {
    generateSmartItinerary.mockReturnValue(new Promise(() => {}));
    render(<TripForm places={[]} days={[1]} />);
    openAIPanel();

    fireEvent.change(screen.getByLabelText("createExperience.lookingFor"), { target: { value: " Playas tranquilas " } });
    fireEvent.click(screen.getByRole("button", { name: /itineraryForm.generateWithAI/ }));

    expect(generateSmartItinerary).toHaveBeenCalledWith(expect.objectContaining({ intention: "Playas tranquilas" }));
  });

  it("hands over what the AI says the route may cost", async () => {
    generateSmartItinerary.mockResolvedValue({ places: [], estimatedBudget: 640 });
    const onEstimatedBudget = jest.fn();
    render(<TripForm places={[]} days={[1]} onEstimatedBudget={onEstimatedBudget} />);
    openAIPanel();

    fireEvent.click(screen.getByRole("button", { name: /itineraryForm.generateWithAI/ }));

    await waitFor(() => expect(onEstimatedBudget).toHaveBeenCalledWith(640));
  });
});

// Regression: the types of place were icons with no name to read on a phone, and a route in a
// van offered "Flight" and "Vineyard".
describe("the type of a place", () => {
  const openStop = () => fireEvent.click(screen.getByRole("button", { expanded: false, name: /Cangas|Aeropuerto/ }));
  const openTypes = () => fireEvent.click(screen.getByRole("button", { name: /itineraryForm.placeType/ }));

  it("shows each type with its name, without a flight or a vineyard", () => {
    render(<LoadedTripForm places={[place("Cangas de Onís", 1)]} days={[1]} />);
    openStop();
    openTypes();

    expect(screen.getByRole("button", { name: "placeCategories.camping" })).toHaveTextContent("placeCategories.camping");
    expect(screen.queryByRole("button", { name: "placeCategories.flight" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "placeCategories.vineyard" })).not.toBeInTheDocument();
  });

  it("keeps a flight on a place that already has it, chosen", () => {
    render(<LoadedTripForm places={[{ ...place("Aeropuerto de Asturias", 1), category: "flight" }]} days={[1]} />);
    openStop();
    openTypes();

    expect(screen.getByRole("button", { name: "placeCategories.flight" })).toHaveAttribute("aria-pressed", "true");
  });

  // Regression: 13 buttons under every place made a trip of ten places a very long page.
  it("shows only the chosen type until the person opens the list, and closes it once one is picked", () => {
    render(<LoadedTripForm places={[place("Cangas de Onís", 1)]} days={[1]} />);
    openStop();

    expect(screen.queryByRole("button", { name: "placeCategories.beach" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /itineraryForm.placeType/ })).toHaveTextContent("placeCategories.other");

    openTypes();
    fireEvent.click(screen.getByRole("button", { name: "placeCategories.beach" }));

    expect(screen.queryByRole("button", { name: "placeCategories.camping" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /itineraryForm.placeType/ })).toHaveTextContent("placeCategories.beach");
  });

  // Regression: a place added by hand stayed as "Other", and almost nobody changed it.
  it("takes the type of the place picked on the map", () => {
    render(<LoadedTripForm places={[place("", 1)]} days={[1]} />);

    fireEvent.click(screen.getByRole("button", { name: "pick from the map" }));

    expect(screen.getByRole("button", { name: /itineraryForm.placeType/ })).toHaveTextContent("placeCategories.beach");
  });

  it("does not change a type the person already picked", () => {
    render(<LoadedTripForm places={[{ ...place("", 1), category: "nature" }]} days={[1]} />);

    fireEvent.click(screen.getByRole("button", { name: "pick from the map" }));

    expect(screen.getByRole("button", { name: /itineraryForm.placeType/ })).toHaveTextContent("placeCategories.nature");
  });
});

// Regression: moving a place to another day, or removing a day, went back to how the places were
// when the last one was added: the name just written was lost, and a saved place lost its id.
describe("PlacesForm keeps what is written", () => {
  const summary = () => writtenPlaces().map(({ id, infoPlace, dayNumber }) => [id, infoPlace.name, dayNumber]);
  const rename = (index, name) => fireEvent.change(screen.getByLabelText(`places.${index}.infoPlace`), { target: { value: name } });

  beforeEach(() => {
    render(<LoadedTripForm places={[{ ...place("Lagos", 1), id: "saved-1" }, { ...place("", 1), id: "saved-2" }, { ...place("Faro", 3), id: "saved-3" }]} days={[1, 2, 3]} />);
    rename(1, "Sagres");
  });

  it("when a place is moved to another day", () => {
    fireEvent.click(document.querySelector("#place-card-1 .form__place-move-day-btn"));

    expect(summary()).toEqual([["saved-1", "Lagos", 1], ["saved-2", "Sagres", 2], ["saved-3", "Faro", 3]]);
  });

  it("when a day is removed, with the later ones moving up", () => {
    fireEvent.click(screen.getByRole("button", { name: "itineraryForm.removeDay: itineraryForm.dayTitle:2" }));

    expect(summary()).toEqual([["saved-1", "Lagos", 1], ["saved-2", "Sagres", 1], ["saved-3", "Faro", 2]]);
  });
});
