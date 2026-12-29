jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual('react');
  return { useFocusEffect: (callback) => { useEffect(() => callback(), [callback]); } };
});
let mockAppConfig;
jest.mock('react-redux', () => ({ useSelector: (selector) => selector({ appConfig: mockAppConfig }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: ({ children }) => children }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('@tobeatraveller/shared', () => ({
  getMyReferralInfo: jest.fn(),
  ...jest.requireActual('../../../../shared/src/utils/referralBalance.js'),
  ...jest.requireActual('../../../../shared/src/store/appConfig/appConfigSelectors.js'),
  COLORS: jest.requireActual('../../../../shared/src/utils/constants/colors.js').COLORS,
}));
jest.mock('../../utils/config', () => ({ WEB_URL: 'https://tobeatraveller.test' }));

import { getMyReferralInfo } from '@tobeatraveller/shared';
import { Share } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReferralScreen from '../../screens/referral/ReferralScreen';

const INITIAL_METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

const renderScreen = async () => {
  render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <ReferralScreen navigation={{ goBack: jest.fn() }} />
    </SafeAreaProvider>
  );
  await act(async () => {});
};

beforeEach(() => {
  mockAppConfig = { billingEnabled: true, loaded: true, failed: false };
  jest.spyOn(Share, 'share').mockResolvedValue({});
});

// Regression: before the first invite the months earned were not shown at all. Only they are:
// "0 invited" beside them would only discourage.
it('offers the reward for both and shows the months earned before the first invite, with a nudge', async () => {
  getMyReferralInfo.mockResolvedValue({ referralCode: 'tbat', invited: 0, rewarded: 0, monthsEarned: 0, monthsWaiting: 0, ownReward: null, invites: [] });

  await renderScreen();

  expect(screen.getByText('referral.rewardForFriend')).toBeTruthy();
  expect(screen.getByText('referral.firstInviteHint')).toBeTruthy();
  expect(screen.getByText('referral.statsRewarded')).toBeTruthy();
  expect(screen.queryByText('referral.statsInvited')).toBeNull();
});

it('shows who was invited once there is someone', async () => {
  getMyReferralInfo.mockResolvedValue({
    referralCode: 'tbat', invited: 1, rewarded: 0,
    invites: [{ id: 'i1', status: 'pending', referredUser: { username: 'ana', avatarUrl: null } }],
  });

  await renderScreen();

  expect(screen.getByText('@ana')).toBeTruthy();
  expect(screen.getByText('referral.inviteStatusPending')).toBeTruthy();
  expect(screen.queryByText('referral.firstInviteHint')).toBeNull();
});

it('does not say a month was unlocked for an invite that gave nothing because of the monthly limit', async () => {
  getMyReferralInfo.mockResolvedValue({
    referralCode: 'tbat', invited: 1, rewarded: 0,
    invites: [{ id: 'i3', status: 'capped', referredUser: { username: 'eva', avatarUrl: null } }],
  });

  await renderScreen();

  expect(screen.getByText('referral.inviteStatusCapped')).toBeTruthy();
  expect(screen.queryByText('referral.inviteStatusRewarded')).toBeNull();
});

it('tells how many rewards can be earned in a month', async () => {
  getMyReferralInfo.mockResolvedValue({ referralCode: 'tbat', invited: 0, rewarded: 0, invites: [], monthlyRewardLimit: 10 });

  await renderScreen();

  expect(screen.getByText('referral.monthlyLimitNote')).toBeTruthy();
});

// Regression-in-waiting: a failed load was silent, leaving disabled buttons and an empty link.
it('says the link could not be loaded and lets them try again', async () => {
  getMyReferralInfo.mockRejectedValueOnce(new Error('offline'));
  getMyReferralInfo.mockResolvedValueOnce({ referralCode: 'tbat', invited: 0, rewarded: 0, invites: [] });

  await renderScreen();
  expect(screen.getByText('referral.loadErrorToast')).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText('common.retry')); });

  expect(screen.queryByText('referral.loadErrorToast')).toBeNull();
  expect(screen.getByText('https://tobeatraveller.test/register?ref=tbat')).toBeTruthy();
});

describe('while billing is off (public beta)', () => {
  beforeEach(() => {
    mockAppConfig = { billingEnabled: false, loaded: true, failed: false };
    getMyReferralInfo.mockResolvedValue({ referralCode: 'tbat', invited: 0, rewarded: 0, invites: [] });
  });

  it('words the invitation as a beta promise, the month being paid when the plans launch', async () => {
    await renderScreen();

    expect(screen.getByText('referral.betaSubtitle')).toBeTruthy();
    expect(screen.getByText('referral.betaHowItWorksStep3')).toBeTruthy();
    expect(screen.getByText('referral.betaNote')).toBeTruthy();
    expect(screen.queryByText('referral.subtitle')).toBeNull();
    expect(screen.queryByText('referral.howItWorksStep3')).toBeNull();
  });

  // Regression: during the beta nothing is paid, so the months earned always read 0, even with friends
  // who had already confirmed their email and shared a trip.
  it('counts the months waiting for the launch and marks whose month is earned', async () => {
    getMyReferralInfo.mockResolvedValue({
      referralCode: 'tbat', invited: 2, rewarded: 0, waiting: 1, monthsEarned: 0, monthsWaiting: 1, ownReward: null,
      invites: [
        { id: 'i4', status: 'waiting', referredUser: { username: 'mar', avatarUrl: null } },
        { id: 'i5', status: 'pending', referredUser: { username: 'teo', avatarUrl: null } },
      ],
    });

    await renderScreen();

    expect(screen.getByText('referral.statsWaiting')).toBeTruthy();
    expect(screen.queryByText('referral.statsRewarded')).toBeNull();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('referral.inviteStatusWaiting')).toBeTruthy();
    expect(screen.getByText('referral.inviteStatusPending')).toBeTruthy();
  });

  it('shares the beta message with the link', async () => {
    await renderScreen();

    await act(async () => { fireEvent.press(screen.getByText('referral.shareButton')); });

    expect(Share.share).toHaveBeenCalledWith({
      message: 'referral.betaShareText https://tobeatraveller.test/register?ref=tbat',
      url: 'https://tobeatraveller.test/register?ref=tbat',
    });
  });
});

it('keeps the usual wording and shares the usual message while billing is on', async () => {
  getMyReferralInfo.mockResolvedValue({ referralCode: 'tbat', invited: 0, rewarded: 0, invites: [] });
  await renderScreen();

  await act(async () => { fireEvent.press(screen.getByText('referral.shareButton')); });

  expect(screen.getByText('referral.subtitle')).toBeTruthy();
  expect(screen.queryByText('referral.betaNote')).toBeNull();
  expect(Share.share).toHaveBeenCalledWith(expect.objectContaining({ message: 'referral.shareText https://tobeatraveller.test/register?ref=tbat' }));
});

// Regression: after a failed answer the screen fell back to "billing off" and told people the
// rewards wait for a launch that may already have happened, and shared that with their friends.
it('keeps the usual wording and message when the billing setting could not be loaded', async () => {
  mockAppConfig = { billingEnabled: false, loaded: true, failed: true };
  getMyReferralInfo.mockResolvedValue({ referralCode: 'tbat', invited: 0, rewarded: 0, invites: [] });
  await renderScreen();

  await act(async () => { fireEvent.press(screen.getByText('referral.shareButton')); });

  expect(screen.getByText('referral.subtitle')).toBeTruthy();
  expect(screen.queryByText('referral.betaNote')).toBeNull();
  expect(Share.share).toHaveBeenCalledWith(expect.objectContaining({ message: 'referral.shareText https://tobeatraveller.test/register?ref=tbat' }));
});

it('does not share until the billing setting is known', async () => {
  mockAppConfig = { billingEnabled: false, loaded: false, failed: false };
  getMyReferralInfo.mockResolvedValue({ referralCode: 'tbat', invited: 0, rewarded: 0, invites: [] });
  await renderScreen();

  expect(screen.getByRole('button', { name: /referral.shareButton/ })).toBeDisabled();
});

// Regression: the month for joining with an invite was counted nowhere, and whoever had not
// invited anyone yet saw no balance at all.
it('says the month for joining comes with the first trip, before inviting anyone', async () => {
  getMyReferralInfo.mockResolvedValue({
    referralCode: 'tbat', invited: 0, rewarded: 0, waiting: 0, monthsEarned: 0, monthsWaiting: 0, ownReward: 'pending', invites: [],
  });

  await renderScreen();

  expect(screen.getByText('referral.progressTitle')).toBeTruthy();
  expect(screen.getByText('referral.ownRewardPending')).toBeTruthy();
});

// Regression: a username with "&" cut the link short, and the invite did not count.
it('keeps the whole code in the link when the username has symbols', async () => {
  getMyReferralInfo.mockResolvedValue({ referralCode: 'ana&leo', invited: 0, rewarded: 0, invites: [] });
  await renderScreen();

  await act(async () => { fireEvent.press(screen.getByText('referral.shareButton')); });

  expect(Share.share).toHaveBeenCalledWith(expect.objectContaining({ url: 'https://tobeatraveller.test/register?ref=ana%26leo' }));
});
