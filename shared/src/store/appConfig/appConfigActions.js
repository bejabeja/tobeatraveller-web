import { fetchAppConfig } from '../../services/appConfig.js';

export const SET_APP_CONFIG = '@appConfig/set';
export const APP_CONFIG_FAILED = '@appConfig/failed';

// A failed answer keeps what was last known (billing off before any), and still counts as an
// answer so the pages waiting for it do not stay blank. `failed` lets the app ask again later.
export const loadAppConfig = () => async (dispatch) => {
    try {
        const { billingEnabled, webPushPublicKey } = await fetchAppConfig();
        dispatch({ type: SET_APP_CONFIG, payload: { billingEnabled: billingEnabled === true, webPushPublicKey: webPushPublicKey ?? null } });
    } catch {
        dispatch({ type: APP_CONFIG_FAILED });
    }
};
