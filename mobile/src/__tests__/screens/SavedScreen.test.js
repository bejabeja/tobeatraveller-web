jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-redux', () => ({ useSelector: (selector) => selector() }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));
jest.mock('@tobeatraveller/shared', () => ({
  ...jest.requireActual('../../../../shared/src/utils/constants/colors.js'),
  getUserFavorites: jest.fn(),
  selectIsAuthenticated: () => true,
}));
jest.mock('../../components/ItineraryCard', () => {
  const { Text } = require('react-native');
  return ({ itinerary }) => <Text>{itinerary.title}</Text>;
});

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { getUserFavorites } from '@tobeatraveller/shared';
import SavedScreen from '../../screens/saved/SavedScreen';

const renderSaved = async (navigation = { navigate: jest.fn() }) => {
  render(<SavedScreen navigation={navigation} />);
  await act(async () => {});
  return navigation;
};

beforeEach(() => { jest.clearAllMocks(); });

// Regression: a failed load emptied the list and said nothing was saved yet.
it('says the saved trips could not be loaded, instead of that there are none, and loads them again', async () => {
  getUserFavorites.mockRejectedValueOnce(new Error('offline'));
  await renderSaved();

  expect(screen.getByText('favorites.errorMsg')).toBeTruthy();
  expect(screen.queryByText('favorites.noSavedTrips')).toBeNull();

  getUserFavorites.mockResolvedValueOnce([{ id: 't1', title: 'Lofoten' }]);
  await act(async () => { fireEvent.press(screen.getByText('common.retry')); });

  expect(screen.getByText('Lofoten')).toBeTruthy();
});

it('offers Explore when nothing is saved yet', async () => {
  getUserFavorites.mockResolvedValueOnce([]);
  const navigation = await renderSaved();

  fireEvent.press(screen.getByText('nav.explore'));

  expect(screen.getByText('favorites.noSavedTrips')).toBeTruthy();
  expect(navigation.navigate).toHaveBeenCalledWith('Explore');
});
