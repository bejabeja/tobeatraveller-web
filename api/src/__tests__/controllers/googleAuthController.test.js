import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../config/config.js', () => ({
    default: { jwtSecret: 'test-secret', appUrl: 'https://web.example.com', googleClientId: 'client-id', nodeEnv: 'test' },
}));

import { GoogleAuthController } from '../../controllers/googleAuthController.js';
import { AuthError } from '../../errors/AuthError.js';
import {
    isIdentityConfirmedWithGoogle, readGoogleSignInState, readPendingGoogleSignup, signGoogleSignInState, signPendingGoogleSignup,
} from '../../utils/googleSignInTokens.js';

const STATE_COOKIE = 'google_sign_in_state';
const PENDING_COOKIE = 'google_pending_signup';
const profile = { googleId: 'google-123', email: 'paula@example.com', name: 'Paula' };

const makeResponse = () => {
    const res = { cookies: {}, cleared: [] };
    res.cookie = vi.fn((name, value, options) => { res.cookies[name] = { value, options }; return res; });
    res.clearCookie = vi.fn((name) => { res.cleared.push(name); return res; });
    res.redirect = vi.fn(() => res);
    res.status = vi.fn(() => res);
    res.json = vi.fn(() => res);
    return res;
};
const makeRequest = (fields = {}) => ({
    protocol: 'https', baseUrl: '/auth', get: () => 'api.example.com', ip: '1.2.3.4', headers: {},
    query: {}, cookies: {}, body: {}, ...fields,
});

describe('GoogleAuthController', () => {
    let googleSignInService;
    let authService;
    let googleOAuth;
    let controller;

    beforeEach(() => {
        googleSignInService = { signIn: vi.fn(), createAccount: vi.fn(), confirmIdentity: vi.fn() };
        authService = {
            openSession: vi.fn().mockResolvedValue({ accessToken: 'access', refreshToken: 'refresh' }),
            setAuthCookies: vi.fn(),
        };
        googleOAuth = {
            buildAuthorizationUrl: vi.fn(({ state }) => `https://accounts.google.com/auth?state=${state}`),
            exchangeCode: vi.fn().mockResolvedValue(profile),
        };
        controller = new GoogleAuthController(googleSignInService, authService, googleOAuth);
    });

    describe('start', () => {
        it('sends the person to Google, remembering where to bring them back and the invite they came with', () => {
            const res = makeResponse();

            controller.start(makeRequest({ query: { returnTo: '/itinerary/abc', ref: 'friend' } }), res, vi.fn());

            const state = readGoogleSignInState(res.cookies[STATE_COOKIE].value);
            expect(state).toMatchObject({ returnTo: '/itinerary/abc', referralCode: 'friend' });
            expect(res.cookies[STATE_COOKIE].options).toMatchObject({ httpOnly: true, path: '/auth/google', sameSite: 'Lax' });
            expect(googleOAuth.buildAuthorizationUrl).toHaveBeenCalledWith({
                redirectUri: 'https://api.example.com/auth/google/callback', state: state.nonce,
            });
            expect(res.redirect).toHaveBeenCalledWith(`https://accounts.google.com/auth?state=${state.nonce}`);
        });

        it('remembers that someone signed in is only confirming it is them', () => {
            const res = makeResponse();

            controller.start(makeRequest({ query: { returnTo: '/settings', intent: 'confirm' } }), res, vi.fn());

            expect(readGoogleSignInState(res.cookies[STATE_COOKIE].value)).toMatchObject({ returnTo: '/settings', confirm: true });
        });

        it('only brings them back to a page of the web itself', () => {
            const res = makeResponse();

            controller.start(makeRequest({ query: { returnTo: '//evil.example.com' } }), res, vi.fn());

            expect(readGoogleSignInState(res.cookies[STATE_COOKIE].value).returnTo).toBe('/');
        });
    });

    describe('callback', () => {
        const stateCookie = (fields = {}) => signGoogleSignInState({ nonce: 'nonce-1', returnTo: '/itinerary/abc', referralCode: 'friend', ...fields });
        const callbackRequest = (fields = {}) => makeRequest({
            query: { code: 'code-1', state: 'nonce-1' }, cookies: { [STATE_COOKIE]: stateCookie() }, ...fields,
        });

        it('signs in the account and goes back to the page they were on', async () => {
            googleSignInService.signIn.mockResolvedValue({ user: { id: 'user-1' } });
            const res = makeResponse();

            await controller.callback(callbackRequest(), res);

            expect(googleOAuth.exchangeCode).toHaveBeenCalledWith({ code: 'code-1', redirectUri: 'https://api.example.com/auth/google/callback' });
            expect(authService.setAuthCookies).toHaveBeenCalledWith(res, 'access', 'refresh');
            expect(res.cleared).toContain(STATE_COOKIE);
            expect(res.redirect).toHaveBeenCalledWith('https://web.example.com/google/signed-in?to=%2Fitinerary%2Fabc');
        });

        it('asks for a username and the terms when there is no account yet, keeping the invite', async () => {
            googleSignInService.signIn.mockResolvedValue({ newAccount: profile });
            const res = makeResponse();

            await controller.callback(callbackRequest(), res);

            expect(readPendingGoogleSignup(res.cookies[PENDING_COOKIE].value)).toMatchObject({ ...profile, referralCode: 'friend' });
            expect(authService.openSession).not.toHaveBeenCalled();
            expect(res.redirect).toHaveBeenCalledWith('https://web.example.com/register/google?to=%2Fitinerary%2Fabc');
        });

        // Regression guard: without the check, a link made by someone else could sign a person
        // into the attacker's Google account (login CSRF).
        it.each([
            ['a state that is not the one sent', { query: { code: 'code-1', state: 'other-nonce' } }],
            ['no state cookie', { cookies: {} }],
        ])('does not sign anyone in with %s', async (_case, fields) => {
            const res = makeResponse();

            await controller.callback(callbackRequest(fields), res);

            expect(googleOAuth.exchangeCode).not.toHaveBeenCalled();
            expect(res.redirect).toHaveBeenCalledWith('https://web.example.com/login?google=failed');
        });

        it('goes back to the login page, saying nothing, when the person cancelled at Google', async () => {
            const res = makeResponse();

            await controller.callback(callbackRequest({ query: { error: 'access_denied', state: 'nonce-1' } }), res);

            expect(googleOAuth.exchangeCode).not.toHaveBeenCalled();
            expect(res.redirect).toHaveBeenCalledWith('https://web.example.com/login?google=cancelled&to=%2Fitinerary%2Fabc');
        });

        it('sends them to log in with their password when the account has an address Google does not answer for', async () => {
            googleSignInService.signIn.mockResolvedValue({ emailInUse: true });
            const res = makeResponse();

            await controller.callback(callbackRequest(), res);

            expect(authService.openSession).not.toHaveBeenCalled();
            expect(res.redirect).toHaveBeenCalledWith('https://web.example.com/login?google=use-password&to=%2Fitinerary%2Fabc');
        });

        it('confirms it is them, for that account only and for a short while, and goes back to the page', async () => {
            googleSignInService.confirmIdentity.mockResolvedValue('user-1');
            const res = makeResponse();

            await controller.callback(callbackRequest({ cookies: { [STATE_COOKIE]: stateCookie({ returnTo: '/settings', confirm: true }) } }), res);

            const confirmation = res.cookies.google_identity_confirmed;
            expect(isIdentityConfirmedWithGoogle(confirmation.value, 'user-1')).toBe(true);
            expect(isIdentityConfirmedWithGoogle(confirmation.value, 'user-2')).toBe(false);
            expect(confirmation.options).toMatchObject({ httpOnly: true, path: '/users/me', maxAge: 5 * 60 * 1000 });
            expect(googleSignInService.signIn).not.toHaveBeenCalled();
            expect(authService.openSession).not.toHaveBeenCalled();
            expect(res.redirect).toHaveBeenCalledWith('https://web.example.com/settings?google=confirmed');
        });

        it('says on the same page that confirming did not work', async () => {
            googleSignInService.confirmIdentity.mockRejectedValue(new AuthError('not linked'));
            const res = makeResponse();

            await controller.callback(callbackRequest({ cookies: { [STATE_COOKIE]: stateCookie({ returnTo: '/settings', confirm: true }) } }), res);

            expect(res.cookies.google_identity_confirmed).toBeUndefined();
            expect(res.redirect).toHaveBeenCalledWith('https://web.example.com/settings?google=failed');
        });

        it('says it failed when Google does not vouch for the person', async () => {
            googleOAuth.exchangeCode.mockRejectedValue(new Error('invalid'));
            const res = makeResponse();

            await controller.callback(callbackRequest(), res);

            expect(googleSignInService.signIn).not.toHaveBeenCalled();
            expect(res.redirect).toHaveBeenCalledWith('https://web.example.com/login?google=failed&to=%2Fitinerary%2Fabc');
        });
    });

    describe('complete', () => {
        const pendingCookie = () => signPendingGoogleSignup({ ...profile, referralCode: 'friend' });
        const chosen = { username: 'paula', termsAccepted: true, ageConfirmed: true, language: 'es' };

        it('makes the account, signs them in and forgets the sign-up in progress', async () => {
            googleSignInService.createAccount.mockResolvedValue({ id: 'user-1', username: 'paula' });
            const res = makeResponse();

            await controller.complete(makeRequest({ body: chosen, cookies: { [PENDING_COOKIE]: pendingCookie() } }), res, vi.fn());

            expect(googleSignInService.createAccount).toHaveBeenCalledWith(
                expect.objectContaining({ ...profile, referralCode: 'friend' }),
                expect.objectContaining({ username: 'paula', termsAccepted: true }),
                { ip: '1.2.3.4', userAgent: null },
            );
            expect(authService.setAuthCookies).toHaveBeenCalledWith(res, 'access', 'refresh');
            expect(res.cleared).toContain(PENDING_COOKIE);
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({ user: { id: 'user-1', username: 'paula' } });
        });

        it('refuses it without the terms accepted', async () => {
            const next = vi.fn();

            await controller.complete(makeRequest({ body: { ...chosen, termsAccepted: false }, cookies: { [PENDING_COOKIE]: pendingCookie() } }), makeResponse(), next);

            expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400, message: 'validation.termsRequired' }));
            expect(googleSignInService.createAccount).not.toHaveBeenCalled();
        });

        // The Google button comes before the two boxes on the sign-up page: whoever creates an
        // account with it must still say they are 16 or older.
        it('refuses it without the age confirmed', async () => {
            const next = vi.fn();

            await controller.complete(makeRequest({ body: { ...chosen, ageConfirmed: undefined }, cookies: { [PENDING_COOKIE]: pendingCookie() } }), makeResponse(), next);

            expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400, message: 'validation.ageRequired' }));
            expect(googleSignInService.createAccount).not.toHaveBeenCalled();
        });

        it('refuses it once the sign-up in progress has run out', async () => {
            const next = vi.fn();

            await controller.complete(makeRequest({ body: chosen }), makeResponse(), next);

            expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
            expect(googleSignInService.createAccount).not.toHaveBeenCalled();
        });
    });

    describe('pending', () => {
        it('shows the email the account will have', () => {
            const res = makeResponse();

            controller.pending(makeRequest({ cookies: { [PENDING_COOKIE]: signPendingGoogleSignup(profile) } }), res, vi.fn());

            expect(res.json).toHaveBeenCalledWith({ email: 'paula@example.com', name: 'Paula', referralCode: null });
        });

        // Regression: someone invited by a friend who chose another Google account lost the invitation.
        it('gives back the invitation code it was started with, so it is kept when another Google account is chosen', () => {
            const res = makeResponse();

            controller.pending(makeRequest({ cookies: { [PENDING_COOKIE]: signPendingGoogleSignup({ ...profile, referralCode: 'friend' }) } }), res, vi.fn());

            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ referralCode: 'friend' }));
        });
    });
});
