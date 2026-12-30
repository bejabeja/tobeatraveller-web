import { clearDepartureTicks } from '../utils/departureTicksStorage';
import { clearAllItineraryDrafts } from '../utils/itineraryDraftStorage';
import { clearRecentSearches } from '../utils/recentSearches';
import { getApiUrl } from "@tobeatraveller/shared";
import { parseError } from "../utils/parseError";

// Where the session was kept before it moved to cookies no script can read. Whoever had one
// there signs in again once; a copy left behind would be just what a script could take.
const LEGACY_TOKEN_KEYS = ['access_token', 'refresh_token'];

export const forgetStoredTokens = () => {
    try {
        LEGACY_TOKEN_KEYS.forEach((key) => localStorage.removeItem(key));
    } catch {
        // Storage the browser does not let the page use holds nothing to forget.
    }
};


export const createNewUser = async (user) => {
    const response = await fetch(`${getApiUrl()}/auth/create`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(user)
    }
    );
    if (!response.ok) {
        await parseError(response, 'Create user failed');
    }
    return response.json();
}

export const login = async (user) => {
    const response = await fetch(`${getApiUrl()}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user),
        credentials: 'include',
    });
    if (!response.ok) await parseError(response, 'Login failed');

    // The session comes back in cookies the page cannot read; the tokens also in the
    // answer are for the app, and are not kept here.
    const data = await response.json();
    return data.user;
};

export const logout = async () => {
    const response = await fetch(`${getApiUrl()}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });

    if (!response.ok) {
        await parseError(response, 'Logout failed');
    }

    clearAllItineraryDrafts();
    clearDepartureTicks();
    clearRecentSearches();

    return response.json();
}

export const GOOGLE_CONFIRM_INTENT = 'confirm';
// What the API says in `?google=` when it sends someone back from Google, as GOOGLE_RESULTS in
// api/src/controllers/googleAuthController.js says it. `?to=` is where they were going.
export const GOOGLE_RESULT_PARAM = 'google';
export const GOOGLE_RETURN_PARAM = 'to';
export const GOOGLE_RESULTS = { failed: 'failed', cancelled: 'cancelled', usePassword: 'use-password', confirmed: 'confirmed' };

// A whole page change, not a request: Google's own pages show in between. `intent: "confirm"`
// is someone already signed in proving it is them, for an account with no password.
export const googleSignInUrl = ({ returnTo, referralCode, intent } = {}) => {
    const params = new URLSearchParams();
    if (returnTo) params.set('returnTo', returnTo);
    if (referralCode) params.set('ref', referralCode);
    if (intent) params.set('intent', intent);
    const query = params.toString();
    return `${getApiUrl()}/auth/google${query ? `?${query}` : ''}`;
};

// The Google account waiting for a username and the terms; null once that has run out.
export const getPendingGoogleSignup = async () => {
    const response = await fetch(`${getApiUrl()}/auth/google/pending`, { credentials: 'include' });
    if (response.status === 404) return null;
    if (!response.ok) await parseError(response, 'Google sign-up failed');
    return response.json();
};

export const completeGoogleSignup = async (signup) => {
    const response = await fetch(`${getApiUrl()}/auth/google/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(signup),
        credentials: 'include',
    });
    if (!response.ok) await parseError(response, 'Google sign-up failed');
    const data = await response.json();
    return data.user;
};
