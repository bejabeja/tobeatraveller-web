import { APP_CONFIG_FAILED, SET_APP_CONFIG } from './appConfigActions.js';

const initialState = {
    billingEnabled: false,
    webPushPublicKey: null,
    loaded: false,
    failed: false,
};

export const appConfigReducer = (state = initialState, action) => {
    switch (action.type) {
        case SET_APP_CONFIG:
            return { ...action.payload, loaded: true, failed: false };
        case APP_CONFIG_FAILED:
            return { ...state, loaded: true, failed: true };
        default:
            return state;
    }
};
