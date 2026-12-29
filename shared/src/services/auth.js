import { parseError } from "../utils/parseError";
import { getApiUrl } from "../utils/apiConfig";
import { tokenStorage } from "../utils/tokenStorage";
import { authFetch, isCookieSession } from "../utils/authFetch";
import { setCachedAuthUser } from "../utils/cachedAuthUser";

const baseUrl = () => getApiUrl();

export const createNewUser = async (user) => {
    const response = await fetch(`${baseUrl()}/auth/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user),
    });
    if (!response.ok) {
        await parseError(response, 'Create user failed');
    }
    return response.json();
};

// In a browser the session comes back in cookies no script can read, and the tokens also in
// the answer are not kept: they are for the phone, which keeps them in its secure storage.
export const login = async (user) => {
    const response = await fetch(`${baseUrl()}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user),
        credentials: isCookieSession() ? 'include' : 'omit',
    });
    if (!response.ok) await parseError(response, 'Login failed');

    const data = await response.json();
    if (!isCookieSession()) {
        await tokenStorage.setItem('access_token', data.accessToken);
        if (data.refreshToken) await tokenStorage.setItem('refresh_token', data.refreshToken);
    }
    return data.user;
};

export const forgotPassword = async (email) => {
    const response = await fetch(`${baseUrl()}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
    });
    if (!response.ok) await parseError(response, 'Forgot password failed');
    return response.json();
};

// Whose password the link changes: `{ email }`. Fails when the link is spent or out of date.
export const checkPasswordResetLink = async (token) => {
    const response = await fetch(`${baseUrl()}/auth/reset-password/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
    });
    if (!response.ok) await parseError(response, 'Check password reset link failed');
    return response.json();
};

// Signs in too, with the session in cookies: the link always opens in a browser.
export const resetPassword = async (token, newPassword) => {
    const response = await fetch(`${baseUrl()}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
        credentials: 'include',
    });
    if (!response.ok) await parseError(response, 'Reset password failed');
    return response.json();
};

// The link in the email lands on the web, whatever app the person signed up from.
export const verifyEmail = async (token) => {
    const response = await fetch(`${baseUrl()}/auth/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
    });
    if (!response.ok) await parseError(response, 'Email verification failed');
    return response.json();
};

// For whoever is signed in and has not confirmed yet: it needs their token.
export const resendVerificationEmail = async () => {
    const response = await authFetch(`${baseUrl()}/auth/resend-verification`, { method: 'POST' });
    if (!response.ok) await parseError(response, 'Could not send the confirmation email');
    return response.json();
};

// Only for an address never confirmed (a typo at signup); the password proves it is still them.
export const changeUnverifiedEmail = async ({ email, currentPassword }) => {
    const response = await authFetch(`${baseUrl()}/auth/unverified-email`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, currentPassword }),
    });
    if (!response.ok) await parseError(response, 'Could not change the email');
    return response.json();
};

// `language` is the app's, for the confirmation sent back to the sender.
// Open to anyone, but a signed-in sender goes with their token, so whoever answers
// can see the account and plan behind the message.
export const sendContact = async ({ name, email, reason, subject, message, language }) => {
    const response = await authFetch(`${baseUrl()}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, reason, subject, message, language }),
    });
    if (!response.ok) await parseError(response, 'Contact failed');
    return response.json();
};

// The refresh token goes with it so the API ends that session, and a copy of it opens nothing.
export const logout = async () => {
    const token = await tokenStorage.getItem('access_token');
    const refreshToken = await tokenStorage.getItem('refresh_token');
    try {
        await fetch(`${baseUrl()}/auth/logout`, {
            method: 'POST',
            credentials: isCookieSession() ? 'include' : 'omit',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ refreshToken }),
        });
    } catch {}
    await tokenStorage.removeItem('access_token');
    await tokenStorage.removeItem('refresh_token');
    await setCachedAuthUser(null);
};
