import { useEffect } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useDispatch, useSelector } from 'react-redux';
import { loadAppConfig, selectAppConfigFailed } from '@tobeatraveller/shared';
import { isOnlineNetState } from './useNetworkStatus';

// When the app settings could not be loaded (a cold start with no signal is normal here), ask
// again as soon as the app is back in front or the connection returns.
export const useRetryAppConfig = () => {
  const dispatch = useDispatch();
  const failed = useSelector(selectAppConfigFailed);

  useEffect(() => {
    if (!failed) return undefined;
    const retry = () => dispatch(loadAppConfig());
    const appStateSubscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') retry();
    });
    const unsubscribeNetInfo = NetInfo.addEventListener((netState) => {
      if (isOnlineNetState(netState)) retry();
    });
    return () => {
      appStateSubscription.remove();
      unsubscribeNetInfo();
    };
  }, [failed, dispatch]);
};
