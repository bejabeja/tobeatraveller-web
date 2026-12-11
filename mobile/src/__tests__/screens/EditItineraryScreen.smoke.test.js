jest.mock('react-redux', () => ({ useDispatch: () => jest.fn(), useSelector: (selector) => selector() }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: 'es' } }) }));
jest.mock('expo-image-picker', () => ({ requestMediaLibraryPermissionsAsync: jest.fn(), launchImageLibraryAsync: jest.fn() }));
// The sections are other tests' business; the van answer is the one thing needed here.
jest.mock('../../screens/itinerary/ItineraryFormShared', () => {
  const none = () => null;
  return {
    ByVanSection: ({ value, onChange }) => {
      const { Switch } = require('react-native');
      return <Switch testID="by-van" value={value} onValueChange={onChange} />;
    },
    BudgetSection: ({ budget, setBudget }) => {
      const { TextInput } = require('react-native');
      return <TextInput testID="budget" value={budget} onChangeText={setBudget} />;
    },
    Card: ({ children }) => children, CategorySection: none, DatesSection: none,
    Field: ({ children }) => children, GallerySection: none, PlacesSection: none, TravellersSection: none,
    VisibilitySection: none, useGalleryPicker: () => jest.fn(), s: {},
  };
});
jest.mock('@tobeatraveller/shared', () => ({
  EXISTING_ITINERARY_VISIBILITY_FALLBACK: true,
  parseDecimalInput: jest.requireActual('../../../../shared/src/utils/decimalInput.js').parseDecimalInput,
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
const save = async () => { await act(async () => { fireEvent.press(screen.getByText('common.save')); }); };

beforeEach(() => jest.clearAllMocks());

describe('editing a trip: by van', () => {
  it('shows the trip as it was saved: by van', async () => {
    await renderScreen({ ...TRIP, byVan: true });

    expect(screen.getByTestId('by-van').props.value).toBe(true);
  });

  it('shows a trip saved before the van answer existed as not by van', async () => {
    await renderScreen(TRIP);

    expect(screen.getByTestId('by-van').props.value).toBe(false);
  });

  // Regression-in-waiting: leaving it out of the body would turn a trip into not-by-van on every save.
  it('sends the answer it was loaded with when the trip is saved without touching it', async () => {
    await renderScreen({ ...TRIP, byVan: true });

    await save();

    expect(savedBody().byVan).toBe(true);
  });

  it('sends the new answer when it is changed', async () => {
    await renderScreen({ ...TRIP, byVan: true });

    fireEvent(screen.getByTestId('by-van'), 'valueChange', false);
    await save();

    expect(savedBody().byVan).toBe(false);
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
    fireEvent(screen.getByTestId('by-van'), 'valueChange', true);

    const event = leave();

    expect(event.preventDefault).toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith('editProfile.discardChanges', 'editProfile.discardChangesDesc', expect.any(Array));
  });

  it('goes back without asking once the change is saved', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen(TRIP);
    fireEvent(screen.getByTestId('by-van'), 'valueChange', true);
    await save();

    const event = leave();

    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
    expect(navigation.goBack).toHaveBeenCalled();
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
