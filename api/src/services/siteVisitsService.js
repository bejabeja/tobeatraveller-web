import { logger } from '../utils/logger.js';
import { VercelAnalyticsRefusedError } from './vercelAnalyticsClient.js';

const DAY_MS = 24 * 60 * 60 * 1000;
// Within the month that Vercel's free plan keeps, whatever the length of the month.
const REPORT_DAYS = 28;
const TOP_ROWS = 10;

export const SITE_VISITS_STATUS = Object.freeze({ READY: 'ready', NOT_CONFIGURED: 'not_configured', REFUSED: 'refused' });

const isoDay = (date) => date.toISOString().slice(0, 10);

const topRows = (rows, dimension) => rows
    .map((row) => ({ name: row[dimension] || null, visitors: row.visitors }))
    .sort((a, b) => b.visitors - a.visitors)
    .slice(0, TOP_ROWS);

// The days before the first visit were not counted, which is not the same as nobody coming: with
// them, the accounts of a month would be read beside the visits of two days.
const sinceFirstVisit = (days) => {
    const firstVisit = days.findLastIndex(({ visitors }) => visitors > 0);
    return firstVisit === -1 ? days : days.slice(0, firstVisit + 1);
};

// How many people come to the web, for the team, beside how many of them sign up. Counts only,
// asked of Vercel each time and kept nowhere here.
export class SiteVisitsService {
    constructor(vercelAnalyticsClient, userRepository) {
        this.vercelAnalyticsClient = vercelAnalyticsClient;
        this.userRepository = userRepository;
    }

    async getReport(now = new Date()) {
        if (!this.vercelAnalyticsClient.isConfigured()) return { status: SITE_VISITS_STATUS.NOT_CONFIGURED };
        try {
            return await this._readReport(now);
        } catch (error) {
            if (!(error instanceof VercelAnalyticsRefusedError)) throw error;
            logger.warn(`[site visits] ${error.message}`);
            return { status: SITE_VISITS_STATUS.REFUSED };
        }
    }

    async _readReport(now) {
        const days = Array.from({ length: REPORT_DAYS }, (_, daysAgo) => isoDay(new Date(now.getTime() - daysAgo * DAY_MS)));
        const range = { since: days.at(-1), until: days[0] };
        const [visitsByDay, referrers, countries, devices, signupsByDay] = await Promise.all([
            this.vercelAnalyticsClient.getVisitorsBy('day', range),
            this.vercelAnalyticsClient.getVisitorsBy('referrerHostname', range),
            this.vercelAnalyticsClient.getVisitorsBy('country', range),
            this.vercelAnalyticsClient.getVisitorsBy('deviceType', range),
            this.userRepository.countSignupsByDay(new Date(`${range.since}T00:00:00Z`)),
        ]);
        const visitors = new Map(visitsByDay.map((row) => [row.timestamp.slice(0, 10), row.visitors]));
        const signups = new Map(signupsByDay.map(({ day, total }) => [day, total]));

        return {
            status: SITE_VISITS_STATUS.READY,
            days: sinceFirstVisit(days.map((day) => ({ day, visitors: visitors.get(day) ?? 0, signups: signups.get(day) ?? 0 }))),
            referrers: topRows(referrers, 'referrerHostname'),
            countries: topRows(countries, 'country'),
            devices: topRows(devices, 'deviceType'),
        };
    }
}
