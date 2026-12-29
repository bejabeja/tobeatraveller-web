import { describe, expect, it } from 'vitest';
import { redactPrivateParams, withoutPrivateParams } from '../../utils/analyticsEvents.js';

describe('withoutPrivateParams', () => {
    it('replaces the referral code in a shared passport link', () => {
        expect(withoutPrivateParams('https://tobeatraveller.com/profile/u1/passport?ref=jane'))
            .toBe('https://tobeatraveller.com/profile/u1/passport?ref=shared');
    });

    it('replaces it wherever it sits among other parameters', () => {
        expect(withoutPrivateParams('https://tobeatraveller.com/register?source=passport&ref=jane&x=1#top'))
            .toBe('https://tobeatraveller.com/register?source=passport&ref=shared&x=1#top');
    });

    it('leaves other values alone', () => {
        expect(withoutPrivateParams('https://tobeatraveller.com/profile/u1?preference=1')).toBe('https://tobeatraveller.com/profile/u1?preference=1');
        expect(withoutPrivateParams(42)).toBe(42);
    });

    // Regression: the link to set a new password reached the analytics whole, and with it anyone could open the account.
    it('hides the token of a link sent by email', () => {
        expect(withoutPrivateParams('https://tobeatraveller.com/reset-password?token=abc123&x=1'))
            .toBe('https://tobeatraveller.com/reset-password?token=hidden&x=1');
    });
});

describe('redactPrivateParams', () => {
    it('cleans the URLs PostHog sends with the event and sets on the person', () => {
        const event = redactPrivateParams({
            event: '$pageview',
            properties: {
                $current_url: 'https://t.com/profile/u1/passport?ref=jane',
                $referrer: 'https://t.com/register?ref=jane',
                $set_once: { $initial_current_url: 'https://t.com/profile/u1/passport?ref=jane' },
                from_shared_link: true,
            },
            $set_once: { $initial_referrer: 'https://t.com/?ref=jane' },
        });

        expect(event.properties).toMatchObject({
            $current_url: 'https://t.com/profile/u1/passport?ref=shared',
            $referrer: 'https://t.com/register?ref=shared',
            $set_once: { $initial_current_url: 'https://t.com/profile/u1/passport?ref=shared' },
            from_shared_link: true,
        });
        expect(event.$set_once.$initial_referrer).toBe('https://t.com/?ref=shared');
        expect(JSON.stringify(event)).not.toContain('jane');
    });

    it('passes through an event without properties', () => {
        expect(redactPrivateParams({ event: 'x' })).toMatchObject({ event: 'x' });
        expect(redactPrivateParams(null)).toBeNull();
    });
});
