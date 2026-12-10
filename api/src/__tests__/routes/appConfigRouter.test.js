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

    afterEach(() => {
        config.billingEnabled = billingWasEnabled;
    });

    it('tells the clients billing is off while every tool is free', () => {
        config.billingEnabled = false;

        const res = respondTo();

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({ billingEnabled: false });
    });

    it('tells the clients billing is on once Stripe is set up', () => {
        config.billingEnabled = true;

        expect(respondTo().json).toHaveBeenCalledWith({ billingEnabled: true });
    });
});
