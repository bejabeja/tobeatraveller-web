import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setApiUrl } from '../../utils/apiConfig.js';
import { APP_CONFIG_FAILED, loadAppConfig, SET_APP_CONFIG } from '../../store/appConfig/appConfigActions.js';
import { appConfigReducer } from '../../store/appConfig/appConfigReducer.js';
import { selectAppConfigFailed, selectAppConfigLoaded, selectBillingConfirmedOff, selectBillingConfirmedOn, selectBillingEnabled } from '../../store/appConfig/appConfigSelectors.js';

const loadWith = async (response) => {
    global.fetch = vi.fn(async () => response);
    const dispatch = vi.fn();
    await loadAppConfig()(dispatch);
    return dispatch;
};

beforeEach(() => setApiUrl('http://api.test'));

describe('loadAppConfig', () => {
    it('stores whether billing is on, asking the API without a session', async () => {
        const dispatch = await loadWith({ ok: true, json: async () => ({ billingEnabled: true }) });

        expect(global.fetch).toHaveBeenCalledWith('http://api.test/config', expect.objectContaining({ signal: expect.any(AbortSignal) }));
        expect(dispatch).toHaveBeenCalledWith({ type: SET_APP_CONFIG, payload: { billingEnabled: true, webPushPublicKey: null } });
    });

    it('keeps the public key browsers need to accept our pushes', async () => {
        const dispatch = await loadWith({ ok: true, json: async () => ({ billingEnabled: false, webPushPublicKey: 'public' }) });

        expect(dispatch).toHaveBeenCalledWith({ type: SET_APP_CONFIG, payload: { billingEnabled: false, webPushPublicKey: 'public' } });
    });

    it('treats anything but an explicit true as billing off', async () => {
        const dispatch = await loadWith({ ok: true, json: async () => ({ billingEnabled: 'yes' }) });

        expect(dispatch).toHaveBeenCalledWith({ type: SET_APP_CONFIG, payload: { billingEnabled: false, webPushPublicKey: null } });
    });

    it('reports the failure, so the pages stop waiting, when the API answers with an error', async () => {
        const dispatch = await loadWith({ ok: false, status: 500, json: async () => ({}) });

        expect(dispatch).toHaveBeenCalledWith({ type: APP_CONFIG_FAILED });
    });

    it('reports the failure when the request itself fails', async () => {
        global.fetch = vi.fn(async () => { throw new TypeError('network down'); });
        const dispatch = vi.fn();

        await loadAppConfig()(dispatch);

        expect(dispatch).toHaveBeenCalledWith({ type: APP_CONFIG_FAILED });
    });

    it('gives up on a request that never answers, and reports the failure', async () => {
        vi.useFakeTimers();
        global.fetch = vi.fn((url, { signal }) => new Promise((resolve, reject) => {
            signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        }));
        const dispatch = vi.fn();

        const loading = loadAppConfig()(dispatch);
        await vi.advanceTimersByTimeAsync(8000);
        await loading;
        vi.useRealTimers();

        expect(dispatch).toHaveBeenCalledWith({ type: APP_CONFIG_FAILED });
    });
});

describe('appConfigReducer', () => {
    it('starts with billing off and not loaded, so the plans are not shown before the API says so', () => {
        const state = { appConfig: appConfigReducer(undefined, { type: '@@init' }) };

        expect(selectBillingEnabled(state)).toBe(false);
        expect(selectAppConfigLoaded(state)).toBe(false);
    });

    // Regression: one failed request turned billing off for the rest of the session, after it had
    // been on, and nothing asked again.
    it('keeps what the API said before when a later request fails, and says it failed', () => {
        const answered = appConfigReducer(undefined, { type: SET_APP_CONFIG, payload: { billingEnabled: true } });
        const state = { appConfig: appConfigReducer(answered, { type: APP_CONFIG_FAILED }) };

        expect(selectBillingEnabled(state)).toBe(true);
        expect(selectAppConfigFailed(state)).toBe(true);
        expect(selectBillingConfirmedOff(state)).toBe(false);
    });

    it('does not take billing for off after a failure with nothing known: it is loaded, but not confirmed', () => {
        const state = { appConfig: appConfigReducer(undefined, { type: APP_CONFIG_FAILED }) };

        expect(selectAppConfigLoaded(state)).toBe(true);
        expect(selectBillingEnabled(state)).toBe(false);
        expect(selectBillingConfirmedOff(state)).toBe(false);
    });

    it('is confirmed off only after the API said so', () => {
        const state = { appConfig: appConfigReducer(undefined, { type: SET_APP_CONFIG, payload: { billingEnabled: false } }) };

        expect(selectBillingConfirmedOff(state)).toBe(true);
        expect(selectAppConfigFailed(state)).toBe(false);
    });

    it('is loaded once the API answered', () => {
        const state = { appConfig: appConfigReducer(undefined, { type: SET_APP_CONFIG, payload: { billingEnabled: true } }) };

        expect(selectBillingEnabled(state)).toBe(true);
        expect(selectAppConfigLoaded(state)).toBe(true);
    });

    // Regression: the menu said "Subscription" until the API answered, then "Free beta".
    it('is not taken for on before the API answered, so nothing reads as charged meanwhile', () => {
        const state = { appConfig: appConfigReducer(undefined, { type: '@@init' }) };

        expect(selectBillingConfirmedOn(state)).toBe(false);
    });

    it('is on once the API said so, and stays on when a later request fails', () => {
        const answered = appConfigReducer(undefined, { type: SET_APP_CONFIG, payload: { billingEnabled: true } });

        expect(selectBillingConfirmedOn({ appConfig: answered })).toBe(true);
        expect(selectBillingConfirmedOn({ appConfig: appConfigReducer(answered, { type: APP_CONFIG_FAILED }) })).toBe(true);
    });
});
