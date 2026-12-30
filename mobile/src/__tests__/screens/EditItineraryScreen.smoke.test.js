jest.mock('react-redux', () => ({ useDispatch: () => jest.fn(), useSelector: (selector) => selector() }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: 'es' } }) }));
jest.mock('expo-image-picker', () => ({ requestMediaLibraryPermissionsAsync: jest.fn(), launchImageLibraryAsync: jest.fn() }));
// The sections are other tests' business; the kind of vehicle is the one thing needed here.
jest.mock('../../screens/itinerary/PlacesSection', () => ({
  PlacesSection: ({ setPlaces }) => {
    const { Text } = require('react-native');
    return <Text onPress={() => setPlaces([{ _key: 'new', name: 'Sagres', label: 'Sagres', category: 'beach', dayNumber: 1, lat: 37, lon: -8.9 }])}>add a place</Text>;
  },
}));
jest.mock('../../screens/itinerary/ItineraryFormShared', () => {
  const none = () => null;
  return {
    VehicleTypeSection: ({ value, onChange }) => {
      const { TextInput } = require('react-native');
      return <TextInput testID="vehicle-type" value={value ?? ''} onChangeText={(text) => onChange(text || null)} />;
    },
    BudgetSection: ({ budget, setBudget }) => {
      const { TextInput } = require('react-native');
      return <TextInput testID="budget" value={budget} onChangeText={setBudget} />;
    },
    Card: ({ children }) => children, CategorySection: none, DatesSection: none,
    Field: ({ children }) => children, GallerySection: none, TravellersSection: none,
    VisibilitySection: none, useGalleryPicker: () => jest.fn(), s: {},
  };
});
let mockChosenDestination;
jest.mock('../../screens/itinerary/DestinationField', () => ({
  DestinationField: ({ onChange }) => {
    const { Text } = require('react-native');
    return <Text onPress={() => onChange(mockChosenDestination)}>change destination</Text>;
  },
}));
jest.mock('@tobeatraveller/shared', () => ({
  COLORS: jest.requireActual('../../../../shared/src/utils/constants/colors.js').COLORS,
  ...jest.requireActual('../../../../shared/src/utils/placeName.js'),
  EXISTING_ITINERARY_VISIBILITY_FALLBACK: true,
  parseDecimalInput: jest.requireActual('../../../../shared/src/utils/decimalInput.js').parseDecimalInput,
  pickableTripCategory: jest.requireActual('../../../../shared/src/utils/constants/constants.js').pickableTripCategory,
  getItineraryById: jest.fn(),
  updateItinerary: jest.fn(),
  selectAuthUser: () => ({ id: 'user-1' }),
  selectMe: () => ({ id: 'user-1' }),
  setUserInfo: jest.fn(),
  setUserInfoItineraries: jest.fn(),
}));

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getItineraryById, updateItinerary } from '@tobeatraveller/shared';
import EditItineraryScreen from '../../screens/itinerary/EditItineraryScreen';

const INITIAL_METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const TRIP = {
  id: 't1', userId: 'user-1', title: 'Algarve', description: '', photoUrl: null, isPublic: false,
  location: { name: 'Faro', label: 'Faro, Portugal', lat: 37, lon: -8 },
  startDate: '2026-10-02T00:00:00.000Z', endDate: '2026-10-04T00:00:00.000Z',
  budget: 500, currency: 'EUR', numberOfPeople: 2, category: 'adventure', places: [], images: [],
};

let beforeRemoveListener;
const navigation = {
  goBack: jest.fn(),
  navigate: jest.fn(),
  popTo: jest.fn(),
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
      <EditItineraryScreen route={{ params: { id: 't1' } }} navigation={navigation} />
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
const save = async () => { await act(async () => { fireEvent.press(screen.getByText('common.saveChanges')); }); };

beforeEach(() => jest.clearAllMocks());

describe('editing a trip: its category', () => {
  // Regression: a road trip opened with it picked but unseen, and was saved with it again.
  it('drops road trip on save, as it is no longer a category', async () => {
    await renderScreen({ ...TRIP, category: 'roadtrip' });

    await save();

    expect(savedBody().category).toBeNull();
  });

  it('keeps a category still given to trips', async () => {
    await renderScreen(TRIP);

    await save();

    expect(savedBody().category).toBe('adventure');
  });
});

describe('editing a trip: kind of vehicle', () => {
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

describe('leaving a trip being edited', () => {
  // Regression: leaving untouched still asked to discard changes, and leaving with the
  // system back or a swipe after editing did not ask at all.
  it('leaves without asking when nothing was changed', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen(TRIP);

    const event = leave();

    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('asks before throwing away a change, however they leave', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen(TRIP);
    fireEvent.changeText(screen.getByTestId('vehicle-type'), 'car');

    const event = leave();

    expect(event.preventDefault).toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith('editProfile.discardChanges', 'editProfile.discardChangesDesc', expect.any(Array));
  });

  it('goes back without asking once the change is saved', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen(TRIP);
    fireEvent.changeText(screen.getByTestId('vehicle-type'), 'car');
    await save();

    const event = leave();

    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
    expect(navigation.goBack).toHaveBeenCalled();
  });
});

describe('a private trip that gets its first places', () => {
  beforeEach(() => { navigation.goBack.mockClear(); navigation.popTo.mockClear(); });

  // Regression-in-waiting: a private trip without places could not be published; once it has them, it can in one tap.
  it('goes back to the trip offering to publish it', async () => {
    await renderScreen(TRIP);
    fireEvent.press(screen.getByText('add a place'));

    await save();

    expect(navigation.popTo).toHaveBeenCalledWith('Itinerary', { id: 't1', justPublished: true });
    expect(navigation.goBack).not.toHaveBeenCalled();
  });

  it('just goes back when the trip already had places', async () => {
    await renderScreen({ ...TRIP, places: [{ id: 'p1', name: 'Faro', label: 'Faro', latitude: 37, longitude: -8, dayNumber: 1, category: 'beach' }] });

    await save();

    expect(navigation.goBack).toHaveBeenCalled();
    expect(navigation.popTo).not.toHaveBeenCalled();
  });
});

// Regression: a Spanish phone keyboard types "120,50", which passed the check but was sent as no
// budget at all.
it('saves a budget typed with a decimal comma', async () => {
  await renderScreen(TRIP);

  fireEvent.changeText(screen.getByTestId('budget'), '120,50');
  await save();

  expect(savedBody().budget).toBe(120.5);
});

describe('editing a trip: its destination', () => {
  it('keeps it when it is not touched', async () => {
    await renderScreen(TRIP);

    await save();

    expect(savedBody().location).toEqual(TRIP.location);
  });

  it('can be changed after creating the trip', async () => {
    mockChosenDestination = { name: 'Asturias', label: 'Asturias, España', coordinates: { lat: 43.3, lon: -5.8 } };
    await renderScreen(TRIP);

    fireEvent.press(screen.getByText('change destination'));
    await save();

    expect(savedBody().location).toEqual({ name: 'Asturias', label: 'Asturias, España', lat: 43.3, lon: -5.8 });
  });
});

// Regression: titles take up to 100 characters, but this screen still turned down those over 50.
it('saves a title of more than 50 characters', async () => {
  const title = '5 días por los pueblos blancos de Andalucía en furgo: Grazalema y Ronda';
  await renderScreen({ ...TRIP, title });

  await save();

  expect(savedBody().title).toBe(title);
});
