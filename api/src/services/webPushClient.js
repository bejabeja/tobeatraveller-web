import { sendNotification } from 'web-push';
import config from '../config/config.js';
import { logger } from '../utils/logger.js';

// Who sends the pushes, for the browser makers to reach us if one goes wrong.
const SENDER_URL = 'https://tobeatraveller.com';
// A reminder that could not be delivered in this time is old news: it is still in the app.
const PUSH_LIFETIME_SECONDS = 2 * 24 * 60 * 60;
const PUSH_TIMEOUT_MS = 8000;
const GONE_STATUSES = [404, 410];

const { webPushPublicKey, webPushPrivateKey } = config;

// Sends one push to a browser, encrypted for it alone. Returns whether that browser still exists.
export const sendWebPush = async ({ token, keys }, payload) => {
    if (!webPushPublicKey || !webPushPrivateKey) return true;
    try {
        await sendNotification({ endpoint: token, keys }, JSON.stringify(payload), {
            vapidDetails: { subject: SENDER_URL, publicKey: webPushPublicKey, privateKey: webPushPrivateKey },
            TTL: PUSH_LIFETIME_SECONDS,
            timeout: PUSH_TIMEOUT_MS,
        });
        return true;
    } catch (error) {
        if (GONE_STATUSES.includes(error.statusCode)) return false;
        logger.warn(`[push] a browser push failed: ${error.statusCode ?? error.message}`);
        return true;
    }
};
