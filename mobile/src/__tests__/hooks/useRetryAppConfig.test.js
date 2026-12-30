let mockFailed = false;
let netListener;
let appStateListener;
const mockDispatch = jest.fn();
const mockRemoveAppState = jest.fn();
const mockUnsubscribeNet = jest.fn();

jest.mock('react-redux', () => ({ useDispatch: () => mockDispatch, useSelector: (selector) => selector() }));
jest.mock('@tobeatraveller/shared', () => ({
  ...jest.requireActual('../../../../shared/src/utils/constants/colors.js'),
  loadAppConfig: () => 'load-app-config',
  selectAppConfigFailed: () => mockFailed,
}));
jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn((listener) => { netListener = listener; return mockUnsubscribeNet; }),
}));
jest.mock('react-native', () => ({
  AppState: { addEventListener: jest.fn((event, listener) => { appStateListener = listener; return { remove: mockRemoveAppState }; }) },
}));

import { renderHook } from '@testing-library/react-native';
import { useRetryAppConfig } from '../../hooks/useRetryAppConfig';

describe('useRetryAppConfig', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFailed = false;
  });

  it('listens for nothing while the settings loaded fine', async () => {
    await renderHook(() => useRetryAppConfig());

    expect(appStateListener).toBeUndefined();
    expect(mockDispatch).not.toHaveBeenCalled();
  });

  it('asks again when the app comes back to the front after the settings failed to load', async () => {
    mockFailed = true;
    await renderHook(() => useRetryAppConfig());

    appStateListener('active');

    expect(mockDispatch).toHaveBeenCalledWith('load-app-config');
  });

  it('asks again when the connection returns, but not while it is still down', async () => {
    mockFailed = true;
    await renderHook(() => useRetryAppConfig());

    netListener({ isConnected: false });
    expect(mockDispatch).not.toHaveBeenCalled();

    netListener({ isConnected: true, isInternetReachable: true });
    expect(mockDispatch).toHaveBeenCalledWith('load-app-config');
  });

  it('stops listening when it unmounts', async () => {
    mockFailed = true;
    const { unmount } = await renderHook(() => useRetryAppConfig());

    unmount();

    expect(mockRemoveAppState).toHaveBeenCalled();
    expect(mockUnsubscribeNet).toHaveBeenCalled();
  });
});
