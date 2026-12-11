import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../../errors/NotFoundError.js';
import { ExchangeRatesService } from '../../services/exchangeRatesService.js';

const ratesResponse = (body, ok = true) => ({ ok, status: ok ? 200 : 503, json: async () => body });
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

describe('ExchangeRatesService.getLatestRates()', () => {
    let fetchMock;

    beforeEach(() => {
        fetchMock = vi.fn().mockResolvedValue(ratesResponse({ base: 'EUR', date: '2026-12-11', rates: { GBP: 0.835, CHF: 0.93 } }));
        vi.stubGlobal('fetch', fetchMock);
    });
    afterEach(() => vi.unstubAllGlobals());

    it('gives the rates of the day for the currency asked, the currency itself worth 1', async () => {
        const rates = await new ExchangeRatesService().getLatestRates('EUR');

        expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get('base')).toBe('EUR');
        expect(rates).toEqual({ base: 'EUR', date: '2026-12-11', rates: { GBP: 0.835, CHF: 0.93, EUR: 1 } });
    });

    it('does not ask the bank again within a few hours', async () => {
        let now = 0;
        const service = new ExchangeRatesService(() => now);

        await service.getLatestRates('EUR');
        now = SIX_HOURS_MS - 1;
        await service.getLatestRates('EUR');
        now = SIX_HOURS_MS;
        await service.getLatestRates('EUR');

        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('fails when the bank cannot be asked, so the stats show each currency apart', async () => {
        fetchMock.mockResolvedValue(ratesResponse({}, false));

        await expect(new ExchangeRatesService().getLatestRates('EUR')).rejects.toThrow('503');
    });

    // Regression: a currency the bank does not publish answered 500 and reached Sentry on every visit to the stats.
    it('says there are no rates for a currency the bank does not publish, as not found', async () => {
        fetchMock.mockResolvedValue({ ok: false, status: 404, json: async () => ({ message: 'not found' }) });

        await expect(new ExchangeRatesService().getLatestRates('MAD')).rejects.toBeInstanceOf(NotFoundError);
    });
});
