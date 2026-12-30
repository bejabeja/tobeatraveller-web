// The visits Vercel counts on the web, without cookies: https://vercel.com/docs/analytics/web-analytics-api
const VISITS_URL = 'https://api.vercel.com/v1/query/web-analytics/visits/aggregate';
const REQUEST_TIMEOUT_MS = 8000;
// The most Vercel gives; without it, only 10 rows and the rest joined in one.
const MAX_ROWS = 100;
const HTTP_BAD_REQUEST = 400;
const HTTP_TOO_MANY_REQUESTS = 429;

// The key, the project or the plan is not the right one: trying again will not change it.
export class VercelAnalyticsRefusedError extends Error {}

export class VercelAnalyticsClient {
    constructor({ token, projectId, teamId }) {
        this.token = token;
        this.projectId = projectId;
        this.teamId = teamId;
    }

    isConfigured() {
        return Boolean(this.token && this.projectId);
    }

    // `since` and `until` are days (YYYY-MM-DD), both counted.
    async getVisitorsBy(dimension, { since, until }) {
        const url = new URL(VISITS_URL);
        url.search = new URLSearchParams({
            projectId: this.projectId,
            ...(this.teamId && { teamId: this.teamId }),
            // To its last second: told only the day, Vercel leaves most of it out unless it groups by day.
            by: dimension, since, until: `${until}T23:59:59Z`, limit: MAX_ROWS,
        });
        const response = await fetch(url.toString(), {
            headers: { Authorization: `Bearer ${this.token}` },
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (!response.ok) {
            const message = `Vercel answered ${response.status} for the visits by ${dimension}`;
            const isRefused = response.status >= HTTP_BAD_REQUEST && response.status < 500 && response.status !== HTTP_TOO_MANY_REQUESTS;
            throw isRefused ? new VercelAnalyticsRefusedError(message) : new Error(message);
        }
        return (await response.json()).data;
    }
}
