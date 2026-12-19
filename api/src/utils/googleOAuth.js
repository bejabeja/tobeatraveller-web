import jwt from 'jsonwebtoken';
import config from '../config/config.js';
import { AuthError } from '../errors/AuthError.js';

const GOOGLE_AUTHORIZATION_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
// Only who the person is: no access to anything else in their Google account.
const GOOGLE_SCOPES = 'openid email profile';
// Addresses Google itself gives out: nobody else can hold one, now or later.
const GOOGLE_EMAIL_DOMAINS = ['gmail.com', 'googlemail.com'];

// Google answers for the address only when it is one of its own or belongs to the organisation
// that runs the account (`hd`). Any other address it confirmed once, and the domain could have
// changed hands since.
const isEmailManagedByGoogle = (email, hostedDomain) => {
    const domain = email.split('@')[1];
    return GOOGLE_EMAIL_DOMAINS.includes(domain) || (typeof hostedDomain === 'string' && hostedDomain.toLowerCase() === domain);
};

export const buildGoogleAuthorizationUrl = ({ redirectUri, state }) => {
    const url = new URL(GOOGLE_AUTHORIZATION_URL);
    url.searchParams.set('client_id', config.googleClientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', GOOGLE_SCOPES);
    url.searchParams.set('state', state);
    url.searchParams.set('prompt', 'select_account');
    return url.toString();
};

// The ID token comes straight from Google's token endpoint over HTTPS, so its signature needs no
// checking (OpenID Connect Core 3.1.3.7); what it says still has to be for this app and current.
const profileFromIdToken = (idToken) => {
    const claims = jwt.decode(idToken);
    const isValid = claims
        && GOOGLE_ISSUERS.includes(claims.iss)
        && claims.aud === config.googleClientId
        && claims.exp * 1000 > Date.now()
        && typeof claims.sub === 'string'
        && typeof claims.email === 'string'
        && claims.email_verified === true;
    if (!isValid) throw new AuthError('Google sign-in not valid');

    const email = claims.email.trim().toLowerCase();
    return {
        googleId: claims.sub, email, name: claims.name ?? null,
        emailManagedByGoogle: isEmailManagedByGoogle(email, claims.hd),
    };
};

export const exchangeCodeForGoogleProfile = async ({ code, redirectUri }) => {
    const response = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            code,
            client_id: config.googleClientId,
            client_secret: config.googleClientSecret,
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
        }).toString(),
    });
    if (!response.ok) throw new AuthError(`Google did not take the sign-in code (${response.status})`);

    const { id_token: idToken } = await response.json();
    return profileFromIdToken(idToken);
};
