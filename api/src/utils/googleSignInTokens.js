import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import config from '../config/config.js';

const STATE_PURPOSE = 'google-sign-in-state';
const PENDING_SIGNUP_PURPOSE = 'google-pending-signup';
const IDENTITY_CONFIRMED_PURPOSE = 'google-identity-confirmed';
// Long enough to pick an account at Google; the name and the terms are a short form after it.
export const GOOGLE_SIGN_IN_STATE_LIFETIME_MS = 10 * 60 * 1000;
export const PENDING_GOOGLE_SIGNUP_LIFETIME_MS = 30 * 60 * 1000;
// Stands in for the password of an account that has none, for what asks for it again (deleting
// the account, downloading its data): long enough to do it, too short to be kept for later.
export const GOOGLE_IDENTITY_CONFIRMATION_LIFETIME_MS = 5 * 60 * 1000;
export const GOOGLE_IDENTITY_CONFIRMED_COOKIE = 'google_identity_confirmed';
export const GOOGLE_IDENTITY_CONFIRMED_COOKIE_PATH = '/users/me';
const RETURN_PATH_MAX_LENGTH = 500;

// A key of their own, so neither can ever pass for an access token signed with the secret itself.
const signingKey = () => crypto.createHmac('sha256', config.jwtSecret).update('google-sign-in').digest();

const sign = (purpose, payload, lifetimeMs) =>
    jwt.sign({ ...payload, purpose }, signingKey(), { expiresIn: Math.floor(lifetimeMs / 1000) });

const read = (purpose, token) => {
    if (typeof token !== 'string') return null;
    try {
        const payload = jwt.verify(token, signingKey());
        return payload.purpose === purpose ? payload : null;
    } catch {
        return null;
    }
};

// `confirm`: someone already signed in proving it is them, not signing in.
export const signGoogleSignInState = ({ nonce, returnTo, referralCode = null, confirm = false }) =>
    sign(STATE_PURPOSE, { nonce, returnTo, referralCode, confirm }, GOOGLE_SIGN_IN_STATE_LIFETIME_MS);

export const readGoogleSignInState = (token) => read(STATE_PURPOSE, token);

export const signPendingGoogleSignup = ({ googleId, email, name = null, referralCode = null }) =>
    sign(PENDING_SIGNUP_PURPOSE, { googleId, email, name, referralCode }, PENDING_GOOGLE_SIGNUP_LIFETIME_MS);

export const readPendingGoogleSignup = (token) => read(PENDING_SIGNUP_PURPOSE, token);

export const signGoogleIdentityConfirmation = ({ userId }) =>
    sign(IDENTITY_CONFIRMED_PURPOSE, { userId }, GOOGLE_IDENTITY_CONFIRMATION_LIFETIME_MS);

// Only for the account it was given for: someone signed in as another cannot use it.
export const isIdentityConfirmedWithGoogle = (token, userId) =>
    Boolean(userId) && read(IDENTITY_CONFIRMED_PURPOSE, token)?.userId === userId;

// Only a page of the web itself: "//other.site" or "/\other.site" would leave it for another site.
export const safeReturnPath = (value) => {
    const isOwnPage = typeof value === 'string'
        && value.length <= RETURN_PATH_MAX_LENGTH
        && value.startsWith('/')
        && !value.startsWith('//')
        && !value.startsWith('/\\');
    return isOwnPage ? value : '/';
};
