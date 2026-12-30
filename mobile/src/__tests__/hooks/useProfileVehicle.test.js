jest.mock('react-redux', () => ({ useSelector: () => ({ id: 'me-1' }) }));
jest.mock('@tobeatraveller/shared', () => ({
  ...jest.requireActual('../../../../shared/src/utils/constants/colors.js'),
  ...jest.requireActual('../../../../shared/src/utils/vehicle.js'),
  getVehicle: jest.fn(),
  saveVehicleProfile: jest.fn(),
  isNetworkError: (err) => err?.message === 'Network request failed',
  selectAuthUser: jest.fn(),
}));
jest.mock('../../utils/offlineCache', () => ({
  cacheGet: jest.fn(),
  cacheSet: jest.fn(),
  vehicleCacheKey: (userId) => `vehicle:${userId}`,
}));

import { act, renderHook, waitFor } from '@testing-library/react-native';
import { getVehicle, saveVehicleProfile } from '@tobeatraveller/shared';
import { cacheGet } from '../../utils/offlineCache';
import { useProfileVehicle } from '../../hooks/useProfileVehicle';

const VAN = { name: 'La Furgo', make: 'Fiat', model: 'Ducato', year: 2019, fuelType: 'diesel', odometerKm: 120000 };

beforeEach(() => {
  jest.clearAllMocks();
  cacheGet.mockResolvedValue(null);
});

describe('useProfileVehicle', () => {
  it('starts from the kind of van on the profile and offers nothing to save', async () => {
    getVehicle.mockResolvedValue({ vehicle: { ...VAN, vehicleType: 'motorhome' } });

    const { result } = await renderHook(() => useProfileVehicle());

    await waitFor(() => expect(result.current.vehicleType).toBe('motorhome'));
    expect(result.current.canSaveToProfile).toBe(false);
  });

  it('offers to save the kind when the profile has none', async () => {
    getVehicle.mockResolvedValue({ vehicle: { ...VAN, vehicleType: null } });

    const { result } = await renderHook(() => useProfileVehicle());

    await waitFor(() => expect(result.current.canSaveToProfile).toBe(true));
  });

  // The profile could not be read: saving would send empty details over the person's van.
  it('offers nothing to save when the profile could not be read', async () => {
    getVehicle.mockRejectedValue(new Error('Server error'));

    const { result } = await renderHook(() => useProfileVehicle());
    await act(async () => {});

    expect(result.current.canSaveToProfile).toBe(false);
  });

  it('offers nothing to save offline without a kept copy of the profile', async () => {
    getVehicle.mockRejectedValue(new Error('Network request failed'));

    const { result } = await renderHook(() => useProfileVehicle());
    await act(async () => {});

    expect(result.current.canSaveToProfile).toBe(false);
  });

  it('saves the kind keeping the rest of the van, and stops offering it', async () => {
    getVehicle.mockResolvedValue({ vehicle: { ...VAN, vehicleType: null } });
    saveVehicleProfile.mockImplementation(async (profile) => profile);
    const { result } = await renderHook(() => useProfileVehicle());
    await waitFor(() => expect(result.current.canSaveToProfile).toBe(true));

    await act(() => result.current.saveToProfile('converted_van'));

    expect(saveVehicleProfile).toHaveBeenCalledWith({ ...VAN, vehicleType: 'converted_van' });
    expect(result.current.canSaveToProfile).toBe(false);
  });
});
