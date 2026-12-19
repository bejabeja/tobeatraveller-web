import { describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';

vi.mock('../../config/config.js', () => ({ default: { jwtSecret: 'test-secret' } }));

import {
    readGoogleSignInState, readPendingGoogleSignup, safeReturnPath,
    signGoogleSignInState, signPendingGoogleSignup,
} from '../../utils/googleSignInTokens.js';

describe('Google sign-in state', () => {
    it('comes back as it went', () => {
        const token = signGoogleSignInState({ nonce: 'n1', returnTo: '/itinerary/abc', referralCode: 'paula' });

        expect(readGoogleSignInState(token)).toMatchObject({ nonce: 'n1', returnTo: '/itinerary/abc', referralCode: 'paula' });
    });

    it.each([
        ['missing', undefined],
        ['changed by hand', 'not-a-token'],
        ['signed with another key', jwt.sign({ purpose: 'google-sign-in-state', nonce: 'n1' }, 'other-key')],
        ['an access token', jwt.sign({ id: 'user-1' }, 'test-secret')],
    ])('is not read when %s', (_case, token) => {
        expect(readGoogleSignInState(token)).toBeNull();
    });

    it('is not taken for an account waiting to be made', () => {
        const state = signGoogleSignInState({ nonce: 'n1', returnTo: '/' });

        expect(readPendingGoogleSignup(state)).toBeNull();
    });
});

describe('Account waiting to be made with Google', () => {
    it('comes back as it went', () => {
        const token = signPendingGoogleSignup({ googleId: 'g-1', email: 'paula@example.com', name: 'Paula', referralCode: null });

        expect(readPendingGoogleSignup(token)).toMatchObject({ googleId: 'g-1', email: 'paula@example.com', name: 'Paula', referralCode: null });
    });

    it('is not taken for a sign-in state', () => {
        const pending = signPendingGoogleSignup({ googleId: 'g-1', email: 'paula@example.com' });

        expect(readGoogleSignInState(pending)).toBeNull();
    });
});

describe('safeReturnPath', () => {
    it.each([
        ['/itinerary/abc?tab=map', '/itinerary/abc?tab=map'],
        ['//evil.example.com', '/'],
        ['/\\evil.example.com', '/'],
        ['https://evil.example.com', '/'],
        [undefined, '/'],
        [42, '/'],
    ])('keeps %s as %s', (value, expected) => {
        expect(safeReturnPath(value)).toBe(expected);
    });
});
