const mockDispatch = jest.fn();
jest.mock('react-redux', () => ({ useDispatch: () => mockDispatch, useSelector: (selector) => selector() }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, vars) => (vars ? `${key}:${vars.count}` : key) }) }));
jest.mock('@tobeatraveller/shared', () => ({
  ...jest.requireActual('../../../../shared/src/utils/constants/colors.js'),
  ...jest.requireActual('../../../../shared/src/utils/placeName.js'),
  followUser: jest.fn(),
  unfollowUser: jest.fn(),
  getSuggestedUsers: jest.fn(),
  setUserInfo: (id) => ({ type: 'setUserInfo', id }),
  selectAuthUser: () => ({ id: 'u1' }),
  ANALYTICS_EVENTS: {
    ONBOARDING_START_STEP_CLICKED: 'onboarding_start_step_clicked',
    USER_FOLLOWED: 'user_followed',
  },
}));
jest.mock('../../utils/analytics', () => ({ trackEvent: jest.fn() }));

import { getSuggestedUsers } from '@tobeatraveller/shared';
import { trackEvent } from '../../utils/analytics';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import OnboardingScreen from '../../screens/auth/OnboardingScreen';

const INITIAL_METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const ANA = { id: 'u2', username: 'ana', totalItineraries: 1 };

const renderScreen = async () => {
  const navigation = { replace: jest.fn(), navigate: jest.fn() };
  render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <OnboardingScreen navigation={navigation} />
    </SafeAreaProvider>
  );
  await act(async () => {});
  return navigation;
};

beforeEach(() => {
  jest.clearAllMocks();
  getSuggestedUsers.mockResolvedValue([]);
});

describe('the first steps', () => {
  // The app is for van life: nobody is asked how they travel any more.
  it('starts everyone with their expenses, their supplies and the list before driving off, without asking how they travel', async () => {
    const navigation = await renderScreen();

    expect(screen.queryByText('travelStyle.question')).toBeNull();
    expect(screen.getByText('onboarding.subtitleStart')).toBeTruthy();
    expect(screen.getByText('onboarding.startExpense')).toBeTruthy();
    expect(screen.getByText('onboarding.startChecklist')).toBeTruthy();

    fireEvent.press(screen.getByText('onboarding.startSupplies'));

    expect(navigation.replace).toHaveBeenCalledWith('Tabs');
    expect(navigation.navigate).toHaveBeenCalledWith('Supplies');
    expect(trackEvent).toHaveBeenCalledWith('onboarding_start_step_clicked', { step: 'startSupplies' });
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'setUserInfo', id: 'u1' });
  });

  it('takes each first step to its own screen: expenses, and the list before driving off', async () => {
    const navigation = await renderScreen();

    fireEvent.press(screen.getByText('onboarding.startExpense'));
    expect(navigation.navigate).toHaveBeenLastCalledWith('VanLog');

    fireEvent.press(screen.getByText('onboarding.startChecklist'));
    expect(navigation.navigate).toHaveBeenLastCalledWith('PackingChecklist');
  });
});

describe('after the first steps', () => {
  const reachFirstSteps = renderScreen;

  it('goes into the app when there is nobody to follow', async () => {
    const navigation = await reachFirstSteps();

    fireEvent.press(screen.getByText('onboarding.skip'));

    expect(navigation.replace).toHaveBeenCalledWith('Tabs');
  });

  it('offers to follow someone when there is, as the last step', async () => {
    getSuggestedUsers.mockResolvedValue([ANA]);
    const navigation = await reachFirstSteps();

    fireEvent.press(screen.getByText('onboarding.skip'));

    expect(screen.getByText('onboarding.followPrompt')).toBeTruthy();
    expect(screen.getByText('@ana')).toBeTruthy();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  // Regression: it asked to follow at least one traveller before it let anyone continue.
  it('lets them continue without following anyone', async () => {
    getSuggestedUsers.mockResolvedValue([ANA]);
    const navigation = await reachFirstSteps();
    fireEvent.press(screen.getByText('onboarding.skip'));

    fireEvent.press(screen.getByText('onboarding.continue'));

    expect(navigation.replace).toHaveBeenCalledWith('Tabs');
  });

  // Regression: three dots to fill and "All set" at the third read as three people they had to follow.
  it('only says how many they follow, with no target to reach', async () => {
    getSuggestedUsers.mockResolvedValue(['ana', 'bea', 'carla'].map((username, i) => ({ id: `u${i + 2}`, username, totalItineraries: 1 })));
    await reachFirstSteps();
    fireEvent.press(screen.getByText('onboarding.skip'));

    for (const button of screen.getAllByText('onboarding.follow')) {
      await act(async () => { fireEvent.press(button); });
    }

    expect(screen.getByText('onboarding.followedCount:3')).toBeTruthy();
    expect(screen.queryByText('onboarding.readyToGo')).toBeNull();
  });

  it('waits for the suggestions before deciding whether there is anyone to follow', async () => {
    getSuggestedUsers.mockReturnValue(new Promise(() => {}));
    const navigation = await reachFirstSteps();

    fireEvent.press(screen.getByText('onboarding.skip'));

    expect(navigation.replace).not.toHaveBeenCalled();
    expect(screen.queryByText('onboarding.followPrompt')).toBeNull();
  });

  // Regression: a failed request left the screen loading forever.
  it('goes on when the suggestions cannot be fetched', async () => {
    getSuggestedUsers.mockRejectedValue(new Error('Network error'));
    const navigation = await reachFirstSteps();

    fireEvent.press(screen.getByText('onboarding.skip'));

    expect(navigation.replace).toHaveBeenCalledWith('Tabs');
  });
});
