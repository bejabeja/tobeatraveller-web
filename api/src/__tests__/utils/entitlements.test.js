import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import config from '../../config/config.js';
import { hasFullAccess, isBillingEnabled } from '../../utils/entitlements.js';

describe('entitlements', () => {
    const billingWasEnabled = config.billingEnabled;

    afterEach(() => {
        config.billingEnabled = billingWasEnabled;
    });

    describe('while billing is on', () => {
        beforeEach(() => {
            config.billingEnabled = true;
        });

        it('limits a free user', () => {
            expect(hasFullAccess({ role: 'user', isPremium: () => false })).toBe(false);
        });

        it('lets a premium user through', () => {
            expect(hasFullAccess({ role: 'user', isPremium: () => true })).toBe(true);
        });

        it('lets staff through', () => {
            expect(hasFullAccess({ role: 'admin', isPremium: () => false })).toBe(true);
        });

        it('limits a user that does not exist', () => {
            expect(hasFullAccess(null)).toBe(false);
        });
    });

    describe('while billing is off', () => {
        beforeEach(() => {
            config.billingEnabled = false;
        });

        it('reports it as off', () => {
            expect(isBillingEnabled()).toBe(false);
        });

        it('leaves a free user without limits', () => {
            expect(hasFullAccess({ role: 'user', isPremium: () => false })).toBe(true);
        });
    });
});
