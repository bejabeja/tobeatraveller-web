// The European Central Bank's reference rates, through Frankfurter: free, with no key, and
// updated once a working day. Asked from here, not from the browser, so the people using the
// app are not sent to a third party, and kept a while so each visit to the stats does not ask again.
import { NotFoundError } from '../errors/NotFoundError.js';

const FRANKFURTER_LATEST_URL = 'https://api.frankfurter.dev/v1/latest';
const RATES_KEPT_FOR_MS = 6 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 5000;
const HTTP_NOT_FOUND = 404;

export class ExchangeRatesService {
    constructor(now = () => Date.now()) {
        this.now = now;
        this.ratesByBase = new Map();
    }

    // How many of each currency one unit of `base` buys, on the day the bank published them.
    async getLatestRates(base) {
        const kept = this.ratesByBase.get(base);
        if (kept && this.now() - kept.fetchedAt < RATES_KEPT_FOR_MS) return kept.rates;

        const url = new URL(FRANKFURTER_LATEST_URL);
        url.searchParams.set('base', base);
        const response = await fetch(url.toString(), { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
        // The bank publishes about thirty currencies: one it does not (the Moroccan dirham) is no fault of ours.
        if (response.status === HTTP_NOT_FOUND) throw new NotFoundError(`No exchange rates for ${base}`);
        if (!response.ok) throw new Error(`Frankfurter answered ${response.status} for ${base}`);

        const { date, rates } = await response.json();
        const latest = { base, date, rates: { ...rates, [base]: 1 } };
        this.ratesByBase.set(base, { rates: latest, fetchedAt: this.now() });
        return latest;
    }
}
