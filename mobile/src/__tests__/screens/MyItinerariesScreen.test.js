const mockDispatch = jest.fn();
let mockLoadError = null;
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-redux', () => ({ useSelector: (selector) => selector(), useDispatch: () => mockDispatch }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock('../../components/ItineraryCard', () => () => null);
jest.mock('@tobeatraveller/shared', () => ({
  ...jest.requireActual('../../../../shared/src/utils/constants/colors.js'),
  filterItineraries: (itineraries) => itineraries,
  itineraryCategories: [],
  VEHICLE_TYPES: [],
  VEHICLE_TYPE_EMOJI: {},
  selectMe: () => ({ id: 'me' }),
  selectMyItineraries: () => [],
  selectMyItinerariesLoading: () => false,
  selectMyItinerariesError: () => mockLoadError,
  setUserInfoItineraries: () => ({ type: 'loadMyTrips' }),
}));

import { fireEvent, render, screen } from '@testing-library/react-native';
import MyItinerariesScreen from '../../screens/myItineraries/MyItinerariesScreen';

beforeEach(() => { mockDispatch.mockClear(); mockLoadError = null; });

// Regression: trips that could not be loaded read as "no trips yet", with an offer to plan the first.
it('says the trips could not be loaded, instead of that there are none, and asks again', () => {
  mockLoadError = 'Network request failed';
  render(<MyItinerariesScreen navigation={{ navigate: jest.fn() }} />);

  fireEvent.press(screen.getByText('common.retry'));

  expect(screen.getByText('profile.tripsLoadError')).toBeTruthy();
  expect(screen.queryByText('myItineraries.noTripsYet')).toBeNull();
  expect(mockDispatch).toHaveBeenCalledWith({ type: 'loadMyTrips' });
});

it('offers to plan the first trip when there are none yet', () => {
  render(<MyItinerariesScreen navigation={{ navigate: jest.fn() }} />);

  expect(screen.getByText('myItineraries.noTripsYet')).toBeTruthy();
  expect(screen.queryByText('common.retry')).toBeNull();
});
