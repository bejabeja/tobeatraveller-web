let mockAuthenticated = true;
let mockMe = null;
let mockMeError = null;
let mockFeed = [];
let mockFeedFailed = false;
const mockDispatch = jest.fn(() => Promise.resolve());

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-redux', () => ({ useDispatch: () => mockDispatch, useSelector: (selector) => selector() }));
let mockFeaturedLanguage = 'en';
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: 'en' } }) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: ({ children }) => children }));
jest.mock('../../components/EmailVerificationBanner', () => ({ EmailVerificationBanner: () => null }));
jest.mock('../../components/NextTripCard', () => () => null);
jest.mock('../../components/VanToday', () => {
  const { Text } = require('react-native');
  return () => <Text>van-today</Text>;
});
jest.mock('../../components/HomeNews', () => {
  const { Text } = require('react-native');
  return () => <Text>home-news</Text>;
});
jest.mock('../../components/WorldMapSection', () => {
  const { Text } = require('react-native');
  return () => <Text>world-map</Text>;
});
jest.mock('../../components/ItineraryCard', () => {
  const { Text } = require('react-native');
  return ({ itinerary }) => <Text>{`trip:${itinerary.title}`}</Text>;
});
jest.mock('../../components/Skeleton', () => {
  const { Text } = require('react-native');
  return { ItineraryCardSkeleton: () => <Text>skeleton</Text>, UserAvatarSkeleton: () => null };
});
jest.mock('../../i18n', () => ({
  __esModule: true,
  default: { language: 'en' },
  changeLanguage: jest.fn(),
}));

jest.mock('@tobeatraveller/shared', () => ({
  ...jest.requireActual('../../../../shared/src/utils/constants/languages.js'),
  ...jest.requireActual('../../../../shared/src/utils/greetingName.js'),
  ...jest.requireActual('../../../../shared/src/utils/homeTab.js'),
  initNotifications: () => 'init-notifications',
  selectMeError: () => mockMeError,
  COLORS: jest.requireActual('../../../../shared/src/utils/constants/colors.js').COLORS,
  getDestinations: jest.fn(() => Promise.resolve([{ name: 'Lisboa', count: 1, lat: 1, lon: 1 }])),
  initFeaturedItineraries: () => 'init-featured',
  initFeaturedUsers: () => 'init-users',
  initFeed: () => 'init-feed',
  refreshUnreadCount: () => 'refresh-unread',
  selectFeaturedItineraries: () => [{ id: 'f1', title: 'Destacado' }],
  selectFeaturedItinerariesLanguage: () => mockFeaturedLanguage,
  selectFeaturedItinerariesLoading: () => false,
  selectFeaturedUsers: () => [],
  selectFeaturedUsersLoading: () => false,
  selectFeed: () => mockFeed,
  selectFeedFailed: () => mockFeedFailed,
  selectFeedLoading: () => false,
  selectIsAuthenticated: () => mockAuthenticated,
  selectBillingConfirmedOff: () => false,
  selectMe: () => mockMe,
  selectAuthUser: () => ({ id: 'u1', username: 'ana' }),
  selectUnreadCount: () => 0,
  selectBillingEnabled: () => true,
}));

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import HomeScreen from '../../screens/home/HomeScreen';

const navigation = { navigate: jest.fn() };
const FEED_TRIP = { id: 's1', title: 'De alguien que sigo' };

const renderHome = async () => {
  render(<HomeScreen navigation={navigation} />);
  await act(async () => {});
};

beforeEach(() => {
  jest.clearAllMocks();
  mockAuthenticated = true;
  mockMe = { id: 'u1', followingListIds: [] };
  mockFeed = [];
  mockFeedFailed = false;
  mockMeError = null;
  mockFeaturedLanguage = 'en';
});

describe('Home for someone signed in', () => {
  // Regression: a feed that could not be loaded looked like nobody they follow having trips.
  it('says the trips of who they follow could not be loaded, and asks again', async () => {
    mockFeedFailed = true;
    await renderHome();
    fireEvent.press(screen.getByText('home.tabFollowing'));
    expect(screen.getByText('explore.errorMsg')).toBeTruthy();
    expect(screen.queryByText('home.noFeedTrips')).toBeNull();
    mockDispatch.mockClear();

    fireEvent.press(screen.getByText('common.retry'));

    expect(mockDispatch).toHaveBeenCalledWith('init-feed');
  });

  // Regression-in-waiting: it was the visitor's Home with a greeting on top, pitch and all.
  it('leaves out the world map and the pitch lines written for visitors', async () => {
    await renderHome();

    expect(screen.getByText('trip:Destacado')).toBeTruthy();
    expect(screen.queryByText('world-map')).toBeNull();
    expect(screen.queryByText('home.featuredSubtitle')).toBeNull();
  });

  // The app is for van life: nobody has to say they live in a van to get its panel.
  it('starts with what is theirs: their day in the van and what is new', async () => {
    await renderHome();

    expect(screen.getByText('home-news')).toBeTruthy();
    expect(screen.getByText('van-today')).toBeTruthy();
  });

  it('greets by first name, not by @username', async () => {
    mockMe = { id: 'u1', name: 'Miriam Abella', username: 'miri', followingListIds: [] };

    await renderHome();

    expect(screen.getByText('home.heroGreeting')).toBeTruthy();
  });

  // Regression: Home opened on "Following", where most of the official routes are in English;
  // for the launch in Spain it opens on discovering, with the routes in Spanish first.
  it('opens on discovering, also when the people they follow have shared trips', async () => {
    mockMe = { id: 'u1', followingListIds: [{ id: 'u2' }] };
    mockFeed = [FEED_TRIP];

    await renderHome();

    expect(screen.getByText('trip:Destacado')).toBeTruthy();
    expect(screen.queryByText('trip:De alguien que sigo')).toBeNull();
  });

  it('shows the trips of the people they follow when they choose that tab', async () => {
    mockMe = { id: 'u1', followingListIds: [{ id: 'u2' }] };
    mockFeed = [FEED_TRIP];
    await renderHome();

    fireEvent.press(screen.getByText('home.tabFollowing'));

    expect(screen.getByText('trip:De alguien que sigo')).toBeTruthy();
  });

});

// Regression-in-waiting: the two tabs sat in the header, far from the trips they change, and a screen reader could not tell which one was on.
describe('Home tabs', () => {
  it('are a set of tabs that says which one is selected, and changes when another is pressed', async () => {
    mockAuthenticated = true;
    mockMe = { id: 'u1', followingListIds: [] };

    await renderHome();

    fireEvent.press(screen.getByText('home.tabFollowing'));

    expect(screen.getByRole('tab', { name: /home.tabFollowing/, selected: true })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /home.tabDiscover/, selected: false })).toBeTruthy();
  });
});

describe('Home for a visitor', () => {
  it('keeps the map and the pitch, which is what it is for', async () => {
    mockAuthenticated = false;
    mockMe = null;

    await renderHome();

    expect(screen.getByText('world-map')).toBeTruthy();
    expect(screen.getByText('home.featuredSubtitle')).toBeTruthy();
    expect(screen.queryByText('home-news')).toBeNull();
    expect(screen.queryByText('van-today')).toBeNull();
  });

  it('puts the way in at the top, with both signing up and logging in', async () => {
    mockAuthenticated = false;
    mockMe = null;
    await renderHome();

    fireEvent.press(screen.getAllByText('nav.login')[0]);
    fireEvent.press(screen.getAllByText('nav.createAccountBtn')[0]);

    expect(navigation.navigate).toHaveBeenCalledWith('Login');
    expect(navigation.navigate).toHaveBeenCalledWith('Register');
  });
});

describe('Home featured routes', () => {
  // Regression: after switching language the home screen kept the official routes in the old one.
  it('asks again for the featured routes it has in another language', async () => {
    mockFeaturedLanguage = 'es';

    await renderHome();

    expect(mockDispatch).toHaveBeenCalledWith('init-featured');
  });

  it('does not ask again for the featured routes it already has in this language', async () => {
    await renderHome();

    expect(mockDispatch).not.toHaveBeenCalledWith('init-featured');
  });
});
