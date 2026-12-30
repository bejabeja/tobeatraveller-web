jest.mock('react-redux', () => ({ useDispatch: () => jest.fn(), useSelector: (selector) => selector() }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, vars) => (vars ? `${key}:${JSON.stringify(vars)}` : key), i18n: { resolvedLanguage: 'en', language: 'en' } }),
}));
jest.mock('expo-image-picker', () => ({ requestMediaLibraryPermissionsAsync: jest.fn(), launchImageLibraryAsync: jest.fn() }));
jest.mock('../../utils/config', () => ({ GEOAPIFY_KEY: 'test' }));
jest.mock('../../hooks/useCurrentLocation', () => ({
  useCurrentLocation: () => ({ getCurrentLocation: jest.fn(), getLocationIfPermitted: jest.fn(), loading: false }),
}));
jest.mock('../../components/UseCurrentLocationButton', () => ({ UseCurrentLocationButton: () => null }));
jest.mock('../../components/ExperienceStartDate', () => () => null);
jest.mock('../../components/PhotoPickerCard', () => ({ PhotoPickerCard: () => null }));
// The sections are other tests' business; the kind of vehicle is the one thing needed here.
jest.mock('../../screens/itinerary/ItineraryFormShared', () => ({
  ...jest.requireActual('../../screens/itinerary/ItineraryFormShared'),
  VehicleTypeSection: ({ value, onChange }) => {
    const { TextInput } = require('react-native');
    return <TextInput testID="vehicle-type" value={value ?? ''} onChangeText={(text) => onChange(text || null)} />;
  },
}));
jest.mock('@tobeatraveller/shared', () => ({
  ...jest.requireActual('../../../../shared/src/utils/tripDays.js'),
  ...jest.requireActual('../../../../shared/src/utils/dayLeg.js'),
  ...jest.requireActual('../../../../shared/src/utils/formatLocale.js'),
  ...jest.requireActual('../../../../shared/src/utils/placeName.js'),
  ...jest.requireActual('../../../../shared/src/utils/experienceDates.js'),
  ...jest.requireActual('../../../../shared/src/utils/experienceStepNote.js'),
  ...jest.requireActual('../../../../shared/src/utils/experienceDescription.js'),
  ...jest.requireActual('../../../../shared/src/utils/constants/constants.js'),
  ...jest.requireActual('../../../../shared/src/utils/constants/colors.js'),
  EXISTING_ITINERARY_VISIBILITY_FALLBACK: true,
  GENERATE_TIMEOUT_MESSAGE: 'AI generation timed out',
  generateSmartItinerary: jest.fn(),
  getItineraryById: jest.fn(),
  updateItinerary: jest.fn(),
  isPremiumRequiredError: () => false,
  reverseGeocode: jest.fn(),
  searchDestinations: jest.fn(),
  selectAuthUser: () => ({ id: 'user-1' }),
  selectMe: () => ({ id: 'user-1', isPremium: true }),
  setUserInfo: jest.fn(),
  setUserInfoItineraries: jest.fn(),
}));

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getItineraryById, updateItinerary } from '@tobeatraveller/shared';
import EditExperienceScreen from '../../screens/itinerary/EditExperienceScreen';

const INITIAL_METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const TRIP = {
  id: 't1', userId: 'user-1', title: 'Ruta por Portugal', photoUrl: null, tripTotalDays: 3, startDate: null,
  category: 'relax', numberOfPeople: 2, isPublic: false,
  location: { name: 'Lisboa', label: 'Lisboa, Portugal', lat: 38, lon: -9 },
  places: [{ id: 'p1', name: 'Praia da Bordeira', description: 'Una playa', category: 'beach', dayNumber: 1, orderIndex: 0, latitude: 1, longitude: 2 }],
};

let beforeRemoveListener;
const navigation = {
  goBack: jest.fn(),
  navigate: jest.fn(),
  dispatch: jest.fn(),
  addListener: jest.fn((event, listener) => {
    if (event === 'beforeRemove') beforeRemoveListener = listener;
    return () => {};
  }),
};

const renderScreen = async (trip) => {
  getItineraryById.mockResolvedValue(trip);
  updateItinerary.mockResolvedValue({});
  render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <EditExperienceScreen route={{ params: { id: 't1' } }} navigation={navigation} />
    </SafeAreaProvider>
  );
  await act(async () => {});
};

// What leaving the screen in any way (back button, Android back, iOS swipe) goes through.
const leave = () => {
  const event = { preventDefault: jest.fn(), data: { action: { type: 'GO_BACK' } } };
  beforeRemoveListener(event);
  return event;
};

const savedBody = () => JSON.parse(updateItinerary.mock.calls[0][1].get('itinerary'));
const save = async () => { await act(async () => { fireEvent.press(screen.getAllByText('createExperience.saveExperience').at(-1)); }); };

beforeEach(() => jest.clearAllMocks());

describe('editing an AI trip: kind of vehicle', () => {
  it('shows the vehicle the trip was saved with', async () => {
    await renderScreen({ ...TRIP, vehicleType: 'car' });

    expect(screen.getByTestId('vehicle-type').props.value).toBe('car');
  });

  // Regression-in-waiting: the API saves what it is sent, so leaving it out would clear it on every save.
  it('sends the vehicle it was loaded with when the trip is saved without touching it', async () => {
    await renderScreen({ ...TRIP, vehicleType: 'car' });

    await save();

    expect(savedBody().vehicleType).toBe('car');
  });

  it('sends no vehicle once it is taken off', async () => {
    await renderScreen({ ...TRIP, vehicleType: 'car' });

    fireEvent.changeText(screen.getByTestId('vehicle-type'), '');
    await save();

    expect(savedBody().vehicleType).toBeNull();
  });
});

describe('editing an AI trip: its budget', () => {
  // Regression: a trip planned on the web with an estimated budget lost it on its first save from the app.
  it('keeps the budget and currency it was saved with', async () => {
    await renderScreen({ ...TRIP, budget: '850.00', currency: 'EUR' });

    await save();

    expect(savedBody()).toMatchObject({ budget: 850, currency: 'EUR' });
  });
});

describe('editing an AI trip: its description', () => {
  // Regression: saving an official route from the app replaced its description with "3-day trip to Lisboa".
  it('keeps a description someone wrote', async () => {
    await renderScreen({ ...TRIP, description: 'La costa vicentina en furgo, de playa en playa.' });

    await save();

    expect(savedBody().description).toBe('La costa vicentina en furgo, de playa en playa.');
  });

  it('writes the automatic one again, so it follows the days and the destination', async () => {
    await renderScreen({ ...TRIP, description: 'createExperience.autoDescription:{"count":3,"destination":"Lisboa","lng":"en"}' });

    await save();

    expect(savedBody().description).toBe('createExperience.autoDescription:{"count":3,"destination":"Lisboa"}');
  });
});

describe('editing an AI trip: its stops', () => {
  // Regression: the API sends the coordinates as text, and a stop typed by hand, at "0.000000", showed as if it had a place.
  it('shows no place for a stop that is not on the map', async () => {
    await renderScreen({ ...TRIP, places: [{ ...TRIP.places[0], latitude: '0.000000', longitude: '0.000000' }] });

    fireEvent.press(screen.getByLabelText('planTrip.changePlace:{"place":"Praia da Bordeira"}'));

    expect(screen.getByLabelText('createExperience.locationLabel').props.value).toBe('');
  });

  // Regression: a trip of 3 days could be saved with stops on day 7.
  it('saves a trip at least as long as its last day with a stop', async () => {
    await renderScreen({ ...TRIP, places: [{ ...TRIP.places[0], dayNumber: 7 }] });

    await save();

    expect(savedBody().totalDays).toBe(7);
  });
});

describe('leaving an AI trip being edited', () => {
  // Regression: leaving after editing, or after generating the route again, lost it all without asking.
  it('asks before throwing away a change', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen(TRIP);
    fireEvent.changeText(screen.getByTestId('vehicle-type'), 'car');

    const event = leave();

    expect(event.preventDefault).toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith('editProfile.discardChanges', 'editProfile.discardChangesDesc', expect.any(Array));
  });

  it('leaves without asking when nothing was changed', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen(TRIP);

    const event = leave();

    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  // Regression: it opened the trip a second time, and going back from it returned to the form.
  it('goes back to the trip without asking once the change is saved', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen(TRIP);
    fireEvent.changeText(screen.getByTestId('vehicle-type'), 'car');
    await save();

    const event = leave();

    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
    expect(navigation.navigate).not.toHaveBeenCalled();
  });
});

// Regression: a public experience could lose all its moments and be sent, for the API to turn it down.
describe('a public experience without moments', () => {
  it('offers to add a moment or keep it private, instead of sending it', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen({ ...TRIP, isPublic: true, places: [] });

    await save();

    expect(updateItinerary).not.toHaveBeenCalled();
    const [title, , buttons] = alertSpy.mock.calls.at(-1);
    expect(title).toBe('createExperience.publishNeedsMoment');
    expect(buttons.map((button) => button.text)).toEqual(['createExperience.keepPrivate', 'createExperience.addMoment']);
    alertSpy.mockRestore();
  });

  it('is saved as private once that is chosen', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen({ ...TRIP, isPublic: true, places: [] });
    await save();

    await act(async () => { alertSpy.mock.calls.at(-1)[2][0].onPress(); });
    await save();

    expect(savedBody().isPublic).toBe(false);
    alertSpy.mockRestore();
  });
});

// Regression: the back arrow opened the questions for the AI, never asked for, instead of leaving.
it('goes back to the trip from the route, and to the route from the questions for the AI', async () => {
  await renderScreen(TRIP);

  fireEvent.press(screen.getByText('planTrip.another'));
  expect(screen.getByText('createExperience.heroInput')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('common.back'));

  expect(screen.getByText('editItinerary.title')).toBeTruthy();
  expect(navigation.goBack).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText('common.back'));
  expect(navigation.goBack).toHaveBeenCalled();
});
