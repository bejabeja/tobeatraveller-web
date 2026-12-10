import { afterEach, describe, expect, it, vi } from 'vitest';
import config from '../../config/config.js';
import { BILLING_DISABLED_FIELD, requireBillingEnabled } from '../../middlewares/requireBillingEnabled.js';
import { ForbiddenError } from '../../errors/ForbiddenError.js';

describe('requireBillingEnabled()', () => {
    const billingWasEnabled = config.billingEnabled;

    afterEach(() => {
        config.billingEnabled = billingWasEnabled;
    });

    it('lets the request through while billing is on', () => {
        config.billingEnabled = true;
        const next = vi.fn();

        requireBillingEnabled({}, {}, next);

        expect(next).toHaveBeenCalledWith();
    });

    it('rejects with a field that tells it apart from a premium wall while billing is off', () => {
        config.billingEnabled = false;
        const next = vi.fn();

        requireBillingEnabled({}, {}, next);

        const error = next.mock.calls[0][0];
        expect(error).toBeInstanceOf(ForbiddenError);
        expect(error.field).toBe(BILLING_DISABLED_FIELD);
    });
});
