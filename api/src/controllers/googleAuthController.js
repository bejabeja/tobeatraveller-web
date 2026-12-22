import crypto from 'crypto';
import config from '../config/config.js';
import { AuthError } from '../errors/AuthError.js';
import { NotFoundError } from '../errors/NotFoundError.js';
import { ValidationError } from '../errors/ValidationError.js';
import { buildGoogleAuthorizationUrl, exchangeCodeForGoogleProfile } from '../utils/googleOAuth.js';
import {
    GOOGLE_IDENTITY_CONFIRMATION_LIFETIME_MS, GOOGLE_IDENTITY_CONFIRMED_COOKIE, GOOGLE_IDENTITY_CONFIRMED_COOKIE_PATH,
    GOOGLE_SIGN_IN_STATE_LIFETIME_MS, PENDING_GOOGLE_SIGNUP_LIFETIME_MS,
    readGoogleSignInState, readPendingGoogleSignup, safeReturnPath,
    signGoogleIdentityConfirmation, signGoogleSignInState, signPendingGoogleSignup,
} from '../utils/googleSignInTokens.js';
import { logger } from '../utils/logger.js';
import { getRequestContext } from '../utils/requestContext.js';
import { googleSignupSchema } from '../utils/schemasValidation.js';

const STATE_COOKIE = 'google_sign_in_state';
const PENDING_SIGNUP_COOKIE = 'google_pending_signup';
const GOOGLE_COOKIE_PATH = '/auth/google';
const NONCE_BYTES = 32;
const REFERRAL_CODE_MAX_LENGTH = 50;
const CONFIRM_INTENT = 'confirm';
// What the web is told in `?google=`, to say it to the person. The web reads them in
// client/src/services/auth.js: a change here goes there too.
export const GOOGLE_RESULTS = { failed: 'failed', cancelled: 'cancelled', usePassword: 'use-password', confirmed: 'confirmed' };
// Lax: Google sends the person back with a plain link, which Lax lets the cookie come with.
const CLEAR_COOKIE_OPTIONS = { httpOnly: true, secure: config.nodeEnv === 'production', sameSite: 'Lax', path: GOOGLE_COOKIE_PATH };
const cookieOptions = (maxAge) => ({ ...CLEAR_COOKIE_OPTIONS, maxAge });

const defaultGoogleOAuth = { buildAuthorizationUrl: buildGoogleAuthorizationUrl, exchangeCode: exchangeCodeForGoogleProfile };

const webPage = (path, returnTo) => {
    const url = new URL(path, config.appUrl);
    if (returnTo) url.searchParams.set('to', returnTo);
    return url.toString();
};

// Back to the login page, which keeps where they were going; or, when they were confirming it is
// them, back to the page they did it from.
const resultPage = (state, result) => {
    const url = new URL(state?.confirm ? state.returnTo : '/login', config.appUrl);
    url.searchParams.set('google', result);
    if (!state?.confirm && state?.returnTo && state.returnTo !== '/') url.searchParams.set('to', state.returnTo);
    return url.toString();
};

const referralCodeFrom = (value) =>
    typeof value === 'string' ? value.trim().slice(0, REFERRAL_CODE_MAX_LENGTH) || null : null;

export class GoogleAuthController {
    constructor(googleSignInService, authService, googleOAuth = defaultGoogleOAuth) {
        this.googleSignInService = googleSignInService;
        this.authService = authService;
        this.googleOAuth = googleOAuth;
    }

    // Google sends the person back here; it has to be one of the addresses set up at Google.
    _callbackUrl(req) {
        return `${req.protocol}://${req.get('host')}${req.baseUrl}/google/callback`;
    }

    start(req, res, next) {
        if (!config.googleClientId) return next(new NotFoundError('Google sign-in is not set up'));

        // Only the browser that started can finish: the nonce comes back from Google and must match
        // the one in its cookie, so nobody can sign someone else into an account of theirs.
        const nonce = crypto.randomBytes(NONCE_BYTES).toString('hex');
        const state = signGoogleSignInState({
            nonce, returnTo: safeReturnPath(req.query.returnTo), referralCode: referralCodeFrom(req.query.ref),
            confirm: req.query.intent === CONFIRM_INTENT,
        });
        res.cookie(STATE_COOKIE, state, cookieOptions(GOOGLE_SIGN_IN_STATE_LIFETIME_MS));
        return res.redirect(this.googleOAuth.buildAuthorizationUrl({ redirectUri: this._callbackUrl(req), state: nonce }));
    }

    async callback(req, res) {
        const state = readGoogleSignInState(req.cookies?.[STATE_COOKIE]);
        res.clearCookie(STATE_COOKIE, CLEAR_COOKIE_OPTIONS);

        if (!state || state.nonce !== req.query.state) return res.redirect(resultPage(null, GOOGLE_RESULTS.failed));
        if (req.query.error) return res.redirect(resultPage(state, GOOGLE_RESULTS.cancelled));
        if (typeof req.query.code !== 'string') return res.redirect(resultPage(state, GOOGLE_RESULTS.failed));

        try {
            const profile = await this.googleOAuth.exchangeCode({ code: req.query.code, redirectUri: this._callbackUrl(req) });
            if (state.confirm) return await this._confirmIdentity(res, state, profile, getRequestContext(req));

            const result = await this.googleSignInService.signIn(profile, getRequestContext(req));
            if (result.emailInUse) return res.redirect(resultPage(state, GOOGLE_RESULTS.usePassword));

            if (result.newAccount) {
                const pending = signPendingGoogleSignup({ ...result.newAccount, referralCode: state.referralCode });
                res.cookie(PENDING_SIGNUP_COOKIE, pending, cookieOptions(PENDING_GOOGLE_SIGNUP_LIFETIME_MS));
                return res.redirect(webPage('/register/google', state.returnTo));
            }

            const { accessToken, refreshToken } = await this.authService.openSession(result.user);
            this.authService.setAuthCookies(res, accessToken, refreshToken);
            return res.redirect(webPage('/google/signed-in', state.returnTo));
        } catch (error) {
            // Not passed on: the person is in the middle of a page change and needs a page, not JSON.
            if (error instanceof AuthError) logger.warn('[google sign-in] refused:', error.message);
            else logger.error('[google sign-in] failed:', error);
            return res.redirect(resultPage(state, GOOGLE_RESULTS.failed));
        }
    }

    async _confirmIdentity(res, state, profile, context) {
        const userId = await this.googleSignInService.confirmIdentity(profile, context);
        res.cookie(GOOGLE_IDENTITY_CONFIRMED_COOKIE, signGoogleIdentityConfirmation({ userId }), {
            ...CLEAR_COOKIE_OPTIONS, path: GOOGLE_IDENTITY_CONFIRMED_COOKIE_PATH, maxAge: GOOGLE_IDENTITY_CONFIRMATION_LIFETIME_MS,
        });
        return res.redirect(resultPage(state, GOOGLE_RESULTS.confirmed));
    }

    pending(req, res, next) {
        const pending = readPendingGoogleSignup(req.cookies?.[PENDING_SIGNUP_COOKIE]);
        if (!pending) return next(new NotFoundError('No Google sign-up in progress'));
        return res.json({ email: pending.email, name: pending.name, referralCode: pending.referralCode ?? null });
    }

    async complete(req, res, next) {
        const result = googleSignupSchema.safeParse(req.body);
        if (!result.success) return next(new ValidationError(result.error.issues[0]?.message || 'Signup validation failed'));

        const pending = readPendingGoogleSignup(req.cookies?.[PENDING_SIGNUP_COOKIE]);
        if (!pending) return next(new NotFoundError('No Google sign-up in progress'));

        try {
            const user = await this.googleSignInService.createAccount(pending, result.data, getRequestContext(req));
            const { accessToken, refreshToken } = await this.authService.openSession(user);
            this.authService.setAuthCookies(res, accessToken, refreshToken);
            res.clearCookie(PENDING_SIGNUP_COOKIE, CLEAR_COOKIE_OPTIONS);
            return res.status(201).json({ user });
        } catch (error) {
            next(error);
        }
    }
}
