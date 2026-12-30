jest.mock('react-i18next', () => {
  const t = (key) => key;
  return { useTranslation: () => ({ t }) };
});

jest.mock('@tobeatraveller/shared', () => ({
  ...jest.requireActual('../../../../shared/src/utils/constants/colors.js'),
  ...jest.requireActual('../../../../shared/src/utils/recap.js'),
  getMyRecap: jest.fn(),
  selectAuthUser: jest.fn(),
}));

let mockUserId;
let nextUser = 0;
jest.mock('react-redux', () => ({ useSelector: () => ({ id: mockUserId }) }));

import { getMyRecap } from '@tobeatraveller/shared';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import RecapBanner from '../../components/RecapBanner';

const renderBanner = async (onPress = jest.fn()) => {
  render(<RecapBanner onPress={onPress} />);
  await act(async () => {});
  return onPress;
};

beforeEach(() => { nextUser += 1; mockUserId = `user-${nextUser}`; });

afterEach(() => {
  jest.useRealTimers();
  getMyRecap.mockReset();
});

it('leads to the recap in December and January', async () => {
  jest.useFakeTimers().setSystemTime(new Date('2027-01-10T10:00:00Z'));
  getMyRecap.mockResolvedValue({ available: true, hasActivity: true });

  const onPress = await renderBanner();
  fireEvent.press(screen.getByText('recap.bannerTitle'));

  expect(onPress).toHaveBeenCalled();
});

// Regression: "Your 2026 on the road is ready" was shown to an account with no trips.
it('is not shown when the year has nothing in it', async () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-12-10T10:00:00Z'));
  getMyRecap.mockResolvedValue({ available: true, hasActivity: false });

  await renderBanner();

  expect(screen.queryByText('recap.bannerTitle')).toBeNull();
});

it('is not shown out of season, without asking for the recap', async () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-09-25T10:00:00Z'));

  await renderBanner();

  expect(getMyRecap).not.toHaveBeenCalled();
  expect(screen.queryByText('recap.bannerTitle')).toBeNull();
});

it('asks once for a year that had something in it', async () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-12-10T10:00:00Z'));
  getMyRecap.mockResolvedValue({ available: true, hasActivity: true });
  await renderBanner();
  screen.unmount();

  await renderBanner();

  expect(screen.getByText('recap.bannerTitle')).toBeTruthy();
  expect(getMyRecap).toHaveBeenCalledTimes(1);
});

it('asks again for another account on the same device', async () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-12-10T10:00:00Z'));
  getMyRecap.mockResolvedValueOnce({ available: true, hasActivity: true });
  await renderBanner();
  screen.unmount();
  mockUserId = 'someone-else';
  getMyRecap.mockResolvedValueOnce({ available: true, hasActivity: false });

  await renderBanner();

  expect(getMyRecap).toHaveBeenCalledTimes(2);
  expect(screen.queryByText('recap.bannerTitle')).toBeNull();
});
