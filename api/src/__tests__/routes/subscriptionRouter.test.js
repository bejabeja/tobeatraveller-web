import express from 'express';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const subscriptionService = vi.hoisted(() => ({
    getMySubscription: vi.fn(),
    createCheckoutSession: vi.fn(),
    createPortalSession: vi.fn(),
    resumeSubscription: vi.fn(),
}));

vi.mock('../../services/subscriptionService.js', () => ({
    SubscriptionService: vi.fn(function SubscriptionService() { return subscriptionService; }),
}));
vi.mock('../../services/stripeClient.js', () => ({ stripeClient: {} }));
vi.mock('../../db/clientPostgres.js', () => ({ default: { query: vi.fn() } }));

import config from '../../config/config.js';
import { BILLING_DISABLED_FIELD } from '../../middlewares/requireBillingEnabled.js';
import { createSubscriptionRouter } from '../../routes/subscriptionRouter.js';

const USER_ID = 'user-1';

describe('/subscription while billing is off', () => {
    const billingWasEnabled = config.billingEnabled;
    let server;
    let baseUrl;

    const post = (path, body = {}) => fetch(`${baseUrl}/subscription${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });

    beforeAll(async () => {
        const app = express();
        app.use(express.json());
        app.use((req, res, next) => { req.user = { id: USER_ID }; next(); });
        app.use('/subscription', createSubscriptionRouter());
        app.use((error, req, res, next) => res.status(error.statusCode ?? 500).json({ field: error.field ?? null }));
        server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
        baseUrl = `http://127.0.0.1:${server.address().port}`;
    });

    afterAll(() => new Promise((resolve) => server.close(resolve)));

    beforeEach(() => {
        vi.clearAllMocks();
        config.billingEnabled = false;
    });

    afterEach(() => {
        config.billingEnabled = billingWasEnabled;
    });

    // Regression: the switch also closed the portal, so someone already paying had no way to cancel.
    it('still opens the billing portal, so whoever already pays can change or cancel it', async () => {
        subscriptionService.createPortalSession.mockResolvedValue({ url: 'https://billing.stripe.test/session' });

        const response = await post('/portal-session');

        expect(response.status).toBe(200);
        expect(subscriptionService.createPortalSession).toHaveBeenCalledWith(USER_ID);
    });

    it('still lets a subscriber undo a cancellation', async () => {
        subscriptionService.resumeSubscription.mockResolvedValue({ status: 'active' });

        const response = await post('/resume');

        expect(response.status).toBe(200);
        expect(subscriptionService.resumeSubscription).toHaveBeenCalledWith(USER_ID);
    });

    it('does not start a new subscription', async () => {
        const response = await post('/checkout-session', { plan: 'monthly' });

        expect(response.status).toBe(403);
        expect(await response.json()).toEqual({ field: BILLING_DISABLED_FIELD });
        expect(subscriptionService.createCheckoutSession).not.toHaveBeenCalled();
    });
});
