import { afterEach, describe, expect, it, vi } from 'vitest';
import config from '../../config/config.js';
import { createAppConfigRouter } from '../../routes/appConfigRouter.js';

const respondTo = () => {
    const handler = createAppConfigRouter().stack[0].route.stack[0].handle;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    handler({}, res);
    return res;
};

describe('GET /config', () => {
    const billingWasEnabled = config.billingEnabled;
    const publicKeyBefore = config.webPushPublicKey;

    afterEach(() => {
        config.billingEnabled = billingWasEnabled;
        config.webPushPublicKey = publicKeyBefore;
    });

    it('tells the clients billing is off while every tool is free', () => {
        config.billingEnabled = false;

        const res = respondTo();

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ billingEnabled: false }));
    });

    it('tells the clients billing is on once Stripe is set up', () => {
        config.billingEnabled = true;

        expect(respondTo().json).toHaveBeenCalledWith(expect.objectContaining({ billingEnabled: true }));
    });

    it('gives the public push key, and only that one', () => {
        config.webPushPublicKey = 'public';

        expect(respondTo().json).toHaveBeenCalledWith({ billingEnabled: expect.any(Boolean), webPushPublicKey: 'public' });
    });

    it('says there is no push key while pushes are not set up', () => {
        config.webPushPublicKey = undefined;

        expect(respondTo().json).toHaveBeenCalledWith(expect.objectContaining({ webPushPublicKey: null }));
    });
});
