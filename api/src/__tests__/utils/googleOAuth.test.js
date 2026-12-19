import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';

vi.mock('../../config/config.js', () => ({
    default: { googleClientId: 'client-id.apps.googleusercontent.com', googleClientSecret: 'client-secret' },
}));

import { buildGoogleAuthorizationUrl, exchangeCodeForGoogleProfile } from '../../utils/googleOAuth.js';
import { AuthError } from '../../errors/AuthError.js';

const REDIRECT_URI = 'https://api.example.com/auth/google/callback';
const nowInSeconds = () => Math.floor(Date.now() / 1000);
const validClaims = () => ({
    iss: 'https://accounts.google.com', aud: 'client-id.apps.googleusercontent.com',
    sub: 'google-123', email: 'Paula@Example.com', email_verified: true, name: 'Paula Smith',
    exp: nowInSeconds() + 300,
});
const answerWithIdToken = (claims) => vi.fn().mockResolvedValue({
    ok: true, json: async () => ({ id_token: jwt.sign(claims, 'any-key', { noTimestamp: true }) }),
});

describe('buildGoogleAuthorizationUrl', () => {
    it('asks Google only for the email and the basic profile, coming back with the state', () => {
        const url = new URL(buildGoogleAuthorizationUrl({ redirectUri: REDIRECT_URI, state: 'nonce-1' }));

        expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
        expect(url.searchParams.get('client_id')).toBe('client-id.apps.googleusercontent.com');
        expect(url.searchParams.get('redirect_uri')).toBe(REDIRECT_URI);
        expect(url.searchParams.get('response_type')).toBe('code');
        expect(url.searchParams.get('scope')).toBe('openid email profile');
        expect(url.searchParams.get('state')).toBe('nonce-1');
    });
});

describe('exchangeCodeForGoogleProfile', () => {
    beforeEach(() => { vi.stubGlobal('fetch', answerWithIdToken(validClaims())); });
    afterEach(() => { vi.unstubAllGlobals(); });

    it('gives the person Google vouches for, the email in lower case', async () => {
        const profile = await exchangeCodeForGoogleProfile({ code: 'code-1', redirectUri: REDIRECT_URI });

        expect(profile).toEqual({ googleId: 'google-123', email: 'paula@example.com', name: 'Paula Smith', emailManagedByGoogle: false });
        const [url, request] = fetch.mock.calls[0];
        expect(url).toBe('https://oauth2.googleapis.com/token');
        const body = new URLSearchParams(request.body);
        expect(body.get('code')).toBe('code-1');
        expect(body.get('client_secret')).toBe('client-secret');
        expect(body.get('redirect_uri')).toBe(REDIRECT_URI);
        expect(body.get('grant_type')).toBe('authorization_code');
    });

    it.each([
        ['a Gmail address', { email: 'paula@gmail.com' }, true],
        ['an address of the organisation that runs the Google account', { email: 'paula@vanco.es', hd: 'vanco.es' }, true],
        ['an address of another organisation than the one that runs it', { email: 'paula@vanco.es', hd: 'other.es' }, false],
        ['an address Google only confirmed once', { email: 'paula@example.com' }, false],
    ])('says whether Google answers for %s', async (_case, claims, managed) => {
        vi.stubGlobal('fetch', answerWithIdToken({ ...validClaims(), ...claims }));

        const profile = await exchangeCodeForGoogleProfile({ code: 'code-1', redirectUri: REDIRECT_URI });

        expect(profile.emailManagedByGoogle).toBe(managed);
    });

    it.each([
        ['made for another app', { aud: 'other-app' }],
        ['not given by Google', { iss: 'https://evil.example.com' }],
        ['already run out', { exp: nowInSeconds() - 10 }],
        ['for an email Google has not confirmed', { email_verified: false }],
        ['without an email', { email: undefined }],
    ])('refuses a sign-in %s', async (_case, change) => {
        vi.stubGlobal('fetch', answerWithIdToken({ ...validClaims(), ...change }));

        await expect(exchangeCodeForGoogleProfile({ code: 'code-1', redirectUri: REDIRECT_URI })).rejects.toBeInstanceOf(AuthError);
    });

    it('refuses a code Google does not take', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 400, json: async () => ({ error: 'invalid_grant' }) }));

        await expect(exchangeCodeForGoogleProfile({ code: 'used-code', redirectUri: REDIRECT_URI })).rejects.toBeInstanceOf(AuthError);
    });
});
