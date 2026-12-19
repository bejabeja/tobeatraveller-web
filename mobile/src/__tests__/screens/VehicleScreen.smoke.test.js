jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual('react');
  return { useFocusEffect: (callback) => { useEffect(() => callback(), [callback]); } };
});
jest.mock('react-redux', () => ({ useSelector: (selector) => selector() }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, vars) => (vars && typeof vars === 'object' ? `${key}(${Object.values(vars).join('/')})` : key),
    i18n: { language: 'en' },
  }),
}));
jest.mock('@tobeatraveller/shared', () => ({
  ...jest.requireActual('../../../../shared/src/utils/vehicle.js'),
  ...jest.requireActual('../../../../shared/src/utils/formatLocale.js'),
  COLORS: { primary: '#B5501B' },
  isNetworkError: (err) => Boolean(err?.isNetworkError),
  userFacingError: (_t, _err, fallback) => fallback,
  selectAuthUser: () => ({ id: 'user-1' }),
  getVehicle: jest.fn(),
  saveVehicleProfile: jest.fn(),
  createMaintenanceReminder: jest.fn(),
  updateMaintenanceReminder: jest.fn(),
  completeMaintenanceReminder: jest.fn(),
  deleteMaintenanceReminder: jest.fn(),
}));
jest.mock('../../utils/alert', () => ({ showAlert: jest.fn() }));
jest.mock('../../hooks/useDiscardGuard', () => ({ useDiscardGuard: () => jest.fn() }));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  completeMaintenanceReminder, createMaintenanceReminder, deleteMaintenanceReminder, getVehicle, saveVehicleProfile, updateMaintenanceReminder,
} from '@tobeatraveller/shared';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { showAlert } from '../../utils/alert';
import { cacheSet, vehicleCacheKey } from '../../utils/offlineCache';
import MaintenanceReminderFormScreen from '../../screens/vehicle/MaintenanceReminderFormScreen';
import VehicleProfileFormScreen from '../../screens/vehicle/VehicleProfileFormScreen';
import VehicleScreen from '../../screens/vehicle/VehicleScreen';

const INITIAL_METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const OIL = {
  id: 'oil', kind: 'oil', label: null, dueOn: null, dueKm: 150000, intervalMonths: 12, intervalKm: 15000,
  lastDoneOn: null, lastDoneKm: null, status: 'soon', daysLeft: null, kmLeft: 500,
};
const VAN = { vehicle: { name: 'La Furgo', make: 'Fiat', model: 'Ducato', year: 2019, fuelType: 'diesel', odometerKm: 149000 }, currentKm: 149500, reminders: [OIL] };
const networkError = () => Object.assign(new Error('offline'), { isNetworkError: true });

const renderWith = async (element) => {
  render(<SafeAreaProvider initialMetrics={INITIAL_METRICS}>{element}</SafeAreaProvider>);
  await act(async () => {});
};

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

describe('VehicleScreen', () => {
  it('shows the van and what it needs, with how much is left', async () => {
    getVehicle.mockResolvedValue(VAN);

    await renderWith(<VehicleScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />);

    expect(screen.getByText('La Furgo')).toBeTruthy();
    expect(screen.getByText('vehicle.status.soon')).toBeTruthy();
    expect(screen.getByText('vehicle.dueKmLeft(150,000/500)')).toBeTruthy();
  });

  it('marks one as done and reads the van again', async () => {
    getVehicle.mockResolvedValue(VAN);
    completeMaintenanceReminder.mockResolvedValue({});
    await renderWith(<VehicleScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />);

    await act(async () => fireEvent.press(screen.getByLabelText('vehicle.markDone: vehicle.kind.oil')));

    expect(completeMaintenanceReminder).toHaveBeenCalledWith('oil');
    expect(getVehicle).toHaveBeenCalledTimes(2);
  });

  it('asks before deleting, and deletes only once confirmed', async () => {
    getVehicle.mockResolvedValue(VAN);
    deleteMaintenanceReminder.mockResolvedValue();
    await renderWith(<VehicleScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />);

    fireEvent.press(screen.getByLabelText('common.delete: vehicle.kind.oil'));
    expect(deleteMaintenanceReminder).not.toHaveBeenCalled();
    const confirm = showAlert.mock.calls[0][2].find((button) => button.style === 'destructive');
    await act(async () => confirm.onPress());

    expect(deleteMaintenanceReminder).toHaveBeenCalledWith('oil');
  });

  // Regression: with no odometer known, a reminder repeating only by km failed on "done" asking
  // for km that there was nowhere to type.
  it("leads to the van's km first when the next due depends on them and they are unknown", async () => {
    const tyres = { ...OIL, id: 'tyres', kind: 'tyres', dueKm: null, dueOn: '2027-01-01', intervalMonths: null, intervalKm: 40000, status: 'ok' };
    getVehicle.mockResolvedValue({ vehicle: null, currentKm: null, reminders: [tyres] });
    const navigation = { navigate: jest.fn(), goBack: jest.fn() };
    await renderWith(<VehicleScreen navigation={navigation} />);

    await act(async () => fireEvent.press(screen.getByLabelText('vehicle.markDone: vehicle.kind.tyres')));
    showAlert.mock.calls[0][2].find((button) => button.style !== 'cancel').onPress();

    expect(completeMaintenanceReminder).not.toHaveBeenCalled();
    expect(navigation.navigate).toHaveBeenCalledWith('VehicleProfileForm', { vehicle: null });
  });

  it('shows the last copy of the van without a connection', async () => {
    await cacheSet(vehicleCacheKey('user-1'), VAN);
    getVehicle.mockRejectedValue(networkError());

    await renderWith(<VehicleScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />);

    expect(screen.getByText('La Furgo')).toBeTruthy();
    expect(screen.getByText('vehicle.needsConnection')).toBeTruthy();
  });
});

describe('MaintenanceReminderFormScreen', () => {
  it('saves a new reminder starting from what most vans need for its kind', async () => {
    createMaintenanceReminder.mockResolvedValue({});
    const navigation = { goBack: jest.fn() };
    await renderWith(<MaintenanceReminderFormScreen navigation={navigation} route={{ params: {} }} />);

    fireEvent.changeText(screen.getByLabelText('vehicle.dueKmLabel'), '150000');
    await act(async () => fireEvent.press(screen.getByText('common.save')));

    expect(createMaintenanceReminder).toHaveBeenCalledWith({
      kind: 'oil', label: null, dueOn: null, dueKm: 150000, intervalMonths: 12, intervalKm: 15000,
    });
    expect(navigation.goBack).toHaveBeenCalled();
  });

  // Regression: once picked, a date could not be taken away, so a reminder could not become km-only.
  it('lets the date be removed to keep only the km', async () => {
    updateMaintenanceReminder.mockResolvedValue({});
    const reminder = { ...OIL, dueOn: '2027-06-01', dueKm: 150000 };
    await renderWith(<MaintenanceReminderFormScreen navigation={{ goBack: jest.fn() }} route={{ params: { reminder } }} />);

    fireEvent.press(screen.getByText('vehicle.clearDate'));
    await act(async () => fireEvent.press(screen.getByText('common.save')));

    expect(updateMaintenanceReminder).toHaveBeenCalledWith('oil', expect.objectContaining({ dueOn: null, dueKm: 150000 }));
  });

  it('asks for a date or km before saving', async () => {
    await renderWith(<MaintenanceReminderFormScreen navigation={{ goBack: jest.fn() }} route={{ params: {} }} />);

    await act(async () => fireEvent.press(screen.getByText('common.save')));

    expect(screen.getByText('validation.maintenanceDueRequired')).toBeTruthy();
    expect(createMaintenanceReminder).not.toHaveBeenCalled();
  });
});

describe('VehicleProfileFormScreen', () => {
  it("saves the van's details", async () => {
    saveVehicleProfile.mockResolvedValue({});
    await renderWith(<VehicleProfileFormScreen navigation={{ goBack: jest.fn() }} route={{ params: {} }} />);

    fireEvent.changeText(screen.getByLabelText('vehicle.make'), 'Fiat');
    fireEvent.changeText(screen.getByLabelText('vehicle.odometer'), '120000');
    await act(async () => fireEvent.press(screen.getByText('common.save')));

    expect(saveVehicleProfile).toHaveBeenCalledWith({ name: null, vehicleType: null, make: 'Fiat', model: null, year: null, fuelType: null, odometerKm: 120000 });
  });

  it('says the year is wrong instead of sending one that cannot be', async () => {
    await renderWith(<VehicleProfileFormScreen navigation={{ goBack: jest.fn() }} route={{ params: {} }} />);

    fireEvent.changeText(screen.getByLabelText('vehicle.year'), '219');
    await act(async () => fireEvent.press(screen.getByText('common.save')));

    expect(screen.getByText(/^validation.yearRange/)).toBeTruthy();
    expect(saveVehicleProfile).not.toHaveBeenCalled();
  });
});
