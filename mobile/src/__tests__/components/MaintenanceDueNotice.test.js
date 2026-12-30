jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, vars) => `${key}:${vars?.count}` }) }));
jest.mock('@tobeatraveller/shared', () => ({
  COLORS: jest.requireActual('../../../../shared/src/utils/constants/colors.js').COLORS,
  ...jest.requireActual('../../../../shared/src/utils/vehicle.js'),
  isNetworkError: (err) => Boolean(err?.isNetworkError),
  getVehicle: jest.fn(),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getVehicle } from '@tobeatraveller/shared';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import MaintenanceDueNotice from '../../components/MaintenanceDueNotice';
import { cacheSet, vehicleCacheKey } from '../../utils/offlineCache';

const renderNotice = async (navigation = { navigate: jest.fn() }) => {
  render(<MaintenanceDueNotice navigation={navigation} userId="user-1" />);
  await act(async () => {});
  return navigation;
};

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

it('says how many things on the van are near or past due, and opens the van', async () => {
  getVehicle.mockResolvedValue({ reminders: [{ status: 'overdue' }, { status: 'soon' }, { status: 'ok' }] });

  const navigation = await renderNotice();
  fireEvent.press(screen.getByText('vehicle.dueSummary:2'));

  expect(navigation.navigate).toHaveBeenCalledWith('Vehicle');
});

it('says nothing when the van is up to date', async () => {
  getVehicle.mockResolvedValue({ reminders: [{ status: 'ok' }] });

  await renderNotice();

  expect(screen.queryByText(/vehicle.dueSummary/)).toBeNull();
});

it('counts from the last copy without a connection', async () => {
  await cacheSet(vehicleCacheKey('user-1'), { reminders: [{ status: 'overdue' }] });
  getVehicle.mockRejectedValue(Object.assign(new Error('offline'), { isNetworkError: true }));

  await renderNotice();

  expect(screen.getByText('vehicle.dueSummary:1')).toBeTruthy();
});
