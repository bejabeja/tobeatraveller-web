import { describe, expect, it } from 'vitest';
import {
    getTripBudgetProgress, getVanLogBreakdownByCurrency, getVanLogDateRangePresets, getVanLogFuelPriceTrend,
    getVanLogCombinedTotal, getVanLogMainCurrency, getVanLogFuelEconomy, getVanLogSpendingByCurrency, groupVanLogEntriesByMonth, groupVanLogEntriesByTrip,
} from '../../utils/vanLogStats.js';
import { getVanLogStatsFromEntries } from '../../utils/vanLogStats.js';

describe('groupVanLogEntriesByMonth', () => {
    it('sums entries in the same month and currency into one total', () => {
        const groups = groupVanLogEntriesByMonth([
            { entryDate: '2026-03-05', amount: 10, currency: 'EUR' },
            { entryDate: '2026-03-12', amount: 5, currency: 'EUR' },
        ]);

        expect(groups).toHaveLength(1);
        expect(groups[0].total).toBe(15);
    });

    it('bails out to a null total once a month mixes currencies', () => {
        const groups = groupVanLogEntriesByMonth([
            { entryDate: '2026-03-05', amount: 10, currency: 'EUR' },
            { entryDate: '2026-03-12', amount: 5, currency: 'USD' },
        ]);

        expect(groups[0].total).toBeNull();
    });

    it('splits entries into separate groups by year and month', () => {
        const groups = groupVanLogEntriesByMonth([
            { entryDate: '2026-03-05', amount: 10, currency: 'EUR' },
            { entryDate: '2026-04-01', amount: 5, currency: 'EUR' },
        ]);

        expect(groups.map((g) => g.key)).toEqual(['2026-03', '2026-04']);
    });
});

describe('getVanLogFuelPriceTrend', () => {
    const fuelEntry = (entryDate, pricePerLiter, currency = 'EUR') => ({
        category: 'fuel', entryDate, pricePerLiter, currency,
    });

    it('returns null with fewer than 3 fuel fill-ups', () => {
        const trend = getVanLogFuelPriceTrend([fuelEntry('2026-03-01', 1.5), fuelEntry('2026-03-10', 1.6)]);
        expect(trend).toBeNull();
    });

    it('returns null when the fill-ups mix currencies', () => {
        const trend = getVanLogFuelPriceTrend([
            fuelEntry('2026-03-01', 1.5, 'EUR'),
            fuelEntry('2026-03-10', 1.6, 'EUR'),
            fuelEntry('2026-03-20', 1.7, 'USD'),
        ]);
        expect(trend).toBeNull();
    });

    it('sorts points oldest first and reports the max price', () => {
        const trend = getVanLogFuelPriceTrend([
            fuelEntry('2026-03-20', 1.7),
            fuelEntry('2026-03-01', 1.5),
            fuelEntry('2026-03-10', 1.6),
        ]);
        expect(trend.points.map((p) => p.entryDate)).toEqual(['2026-03-01', '2026-03-10', '2026-03-20']);
        expect(trend.maxPrice).toBe(1.7);
    });
});

describe('getTripBudgetProgress', () => {
    const trip = { budget: '500', currency: 'EUR' };

    it('compares what was spent in the trip currency against its budget', () => {
        const progress = getTripBudgetProgress(trip, [{ currency: 'EUR', total: 125 }]);

        expect(progress).toEqual({
            spent: 125, budget: 500, currency: 'EUR', estimated: false, isOver: false, overBy: 0, remaining: 375, fillPercent: 25,
        });
    });

    it('reports how much the budget is exceeded and caps the bar at 100%', () => {
        const progress = getTripBudgetProgress(trip, [{ currency: 'EUR', total: 620 }]);

        expect(progress.isOver).toBe(true);
        expect(progress.overBy).toBe(120);
        expect(progress.remaining).toBe(0);
        expect(progress.fillPercent).toBe(100);
    });

    it('is not over budget when spend equals the budget exactly', () => {
        const progress = getTripBudgetProgress(trip, [{ currency: 'EUR', total: 500 }]);

        expect(progress.isOver).toBe(false);
        expect(progress.overBy).toBe(0);
        expect(progress.remaining).toBe(0);
    });

    it('shows zero spent when nothing has been logged at all yet', () => {
        const progress = getTripBudgetProgress(trip, []);

        expect(progress.spent).toBe(0);
        expect(progress.fillPercent).toBe(0);
    });

    it('returns null when spend is logged only in another currency, instead of a misleading zero', () => {
        expect(getTripBudgetProgress(trip, [{ currency: 'USD', total: 80 }])).toBeNull();
    });

    it('ignores spend in other currencies when the trip currency also has some', () => {
        const progress = getTripBudgetProgress(trip, [{ currency: 'USD', total: 80 }, { currency: 'EUR', total: 50 }]);

        expect(progress.spent).toBe(50);
    });

    it('adds the spend in other currencies to the budget at today\'s rate, as an estimate', () => {
        const rates = { base: 'EUR', date: '2026-12-11', rates: { EUR: 1, CHF: 0.9 } };

        const progress = getTripBudgetProgress(trip, [{ currency: 'EUR', total: 50 }, { currency: 'CHF', total: 90 }], rates);

        expect(progress.spent).toBeCloseTo(150);
        expect(progress.estimated).toBe(true);
    });

    it('counts spend logged only in another currency once the rates come', () => {
        const rates = { base: 'EUR', date: '2026-12-11', rates: { EUR: 1, USD: 1.25 } };

        const progress = getTripBudgetProgress(trip, [{ currency: 'USD', total: 80 }], rates);

        expect(progress.spent).toBeCloseTo(64);
        expect(progress.currency).toBe('EUR');
    });

    it('does not convert with rates from a currency other than the trip\'s', () => {
        const rates = { base: 'USD', date: '2026-12-11', rates: { USD: 1, EUR: 0.8 } };

        const progress = getTripBudgetProgress(trip, [{ currency: 'USD', total: 80 }, { currency: 'EUR', total: 50 }], rates);

        expect(progress.spent).toBe(50);
        expect(progress.estimated).toBe(false);
    });

    it.each([
        ['no trip', null],
        ['no budget', { budget: null, currency: 'EUR' }],
        ['a zero budget', { budget: '0', currency: 'EUR' }],
        ['a non numeric budget', { budget: 'abc', currency: 'EUR' }],
    ])('returns null for %s', (_label, tripCase) => {
        expect(getTripBudgetProgress(tripCase, [{ currency: 'EUR', total: 10 }])).toBeNull();
    });
});

describe('getVanLogDateRangePresets', () => {
    const rangeOf = (presets, key) => {
        const { dateFrom, dateTo } = presets.find((preset) => preset.key === key);
        return [dateFrom, dateTo];
    };
    const presets = getVanLogDateRangePresets(new Date(2026, 8, 29, 23, 30));

    it('makes today a one day range', () => {
        expect(rangeOf(presets, 'today')).toEqual(['2026-09-29', '2026-09-29']);
    });

    it('counts today as one of the last 7 days', () => {
        expect(rangeOf(presets, 'last7')).toEqual(['2026-09-23', '2026-09-29']);
    });

    it('counts today as one of the last 30 days, crossing into the previous month', () => {
        expect(rangeOf(presets, 'last30')).toEqual(['2026-08-31', '2026-09-29']);
    });

    it('starts this month on its first day', () => {
        expect(rangeOf(presets, 'thisMonth')).toEqual(['2026-09-01', '2026-09-29']);
    });

    it('uses the local calendar day late at night instead of the UTC one', () => {
        const lateLocalNight = getVanLogDateRangePresets(new Date(2026, 0, 1, 23, 59));

        expect(rangeOf(lateLocalNight, 'today')).toEqual(['2026-01-01', '2026-01-01']);
    });

    it('crosses a year boundary for the last 7 days', () => {
        const newYear = getVanLogDateRangePresets(new Date(2026, 0, 3));

        expect(rangeOf(newYear, 'last7')).toEqual(['2025-12-28', '2026-01-03']);
    });
});

describe('groupVanLogEntriesByTrip', () => {
    const portugal = { id: 'trip-pt', title: 'Portugal' };
    const alps = { id: 'trip-alps', title: 'Alps' };

    it('sums each trip\'s expenses into its own total', () => {
        const groups = groupVanLogEntriesByTrip([
            { id: 'a', itinerary: portugal, amount: 10, currency: 'EUR' },
            { id: 'b', itinerary: alps, amount: 7, currency: 'EUR' },
            { id: 'c', itinerary: portugal, amount: 5, currency: 'EUR' },
        ]);

        expect(groups.map((group) => [group.title, group.total])).toEqual([['Portugal', 15], ['Alps', 7]]);
        expect(groups[0].entries.map((entry) => entry.id)).toEqual(['a', 'c']);
    });

    it('orders trips by their most recent expense, following the order of the entries', () => {
        const groups = groupVanLogEntriesByTrip([
            { id: 'newest', itinerary: alps, amount: 1, currency: 'EUR' },
            { id: 'older', itinerary: portugal, amount: 1, currency: 'EUR' },
        ]);

        expect(groups.map((group) => group.tripId)).toEqual(['trip-alps', 'trip-pt']);
    });

    it('puts expenses without a trip in a last group with no trip id, even when they are the newest', () => {
        const groups = groupVanLogEntriesByTrip([
            { id: 'loose', itinerary: null, amount: 3, currency: 'EUR' },
            { id: 'linked', itinerary: portugal, amount: 4, currency: 'EUR' },
        ]);

        expect(groups.map((group) => group.tripId)).toEqual(['trip-pt', null]);
        expect(groups[1].title).toBeNull();
        expect(groups[1].total).toBe(3);
    });

    it('leaves the total null for a trip whose expenses are in different currencies', () => {
        const groups = groupVanLogEntriesByTrip([
            { id: 'a', itinerary: portugal, amount: 10, currency: 'EUR' },
            { id: 'b', itinerary: portugal, amount: 5, currency: 'USD' },
        ]);

        expect(groups[0].total).toBeNull();
    });

    it('keeps entries without an amount in the group without changing its total', () => {
        const groups = groupVanLogEntriesByTrip([
            { id: 'a', itinerary: portugal, amount: 10, currency: 'EUR' },
            { id: 'b', itinerary: portugal, amount: null, currency: null },
        ]);

        expect(groups[0].entries).toHaveLength(2);
        expect(groups[0].total).toBe(10);
    });

    it('returns no groups for no entries', () => {
        expect(groupVanLogEntriesByTrip([])).toEqual([]);
    });
});

describe('getVanLogSpendingByCurrency', () => {
    const entry = (entryDate, amount, currency = 'EUR') => ({ entryDate, amount, currency });

    it('keeps each currency apart instead of adding them together', () => {
        const summaries = getVanLogSpendingByCurrency([
            entry('2026-03-05', 10, 'EUR'), entry('2026-03-06', 20, 'EUR'), entry('2026-03-06', 100, 'MAD'),
        ]);

        expect(summaries.map(({ currency, total }) => [currency, total])).toEqual([['EUR', 30], ['MAD', 100]]);
    });

    // Regression: the average counted every day from the first expense to the last, the months
    // at home between two trips included, and came out far below what a day on the road costs.
    it('averages over the days with some expense, not the days at home in between', () => {
        const [eur] = getVanLogSpendingByCurrency([entry('2026-03-01', 30), entry('2026-03-01', 10), entry('2026-06-10', 20)]);

        expect(eur.days).toBe(102);
        expect(eur.spendingDays).toBe(2);
        expect(eur.averagePerDay).toBe(30);
    });

    it('keeps the chosen date range for the chart, and the average still over the days with expenses', () => {
        const [eur] = getVanLogSpendingByCurrency(
            [entry('2026-03-05', 30)],
            { dateFrom: '2026-03-01', dateTo: '2026-03-30' }
        );

        expect(eur.days).toBe(30);
        expect(eur.averagePerDay).toBe(30);
    });

    it('counts a single day as one day', () => {
        const [eur] = getVanLogSpendingByCurrency([entry('2026-03-05', 12)]);

        expect(eur.days).toBe(1);
        expect(eur.averagePerDay).toBe(12);
    });

    it('ignores entries without an amount', () => {
        const summaries = getVanLogSpendingByCurrency([entry('2026-03-05', 10), { entryDate: '2026-03-06', amount: null, currency: 'EUR' }]);

        expect(summaries[0].count).toBe(1);
    });

    it('returns nothing when there are no priced entries', () => {
        expect(getVanLogSpendingByCurrency([])).toEqual([]);
    });

    it('buckets by day, filling days without expenses with zero, for a span of up to a month', () => {
        const [eur] = getVanLogSpendingByCurrency([entry('2026-03-01', 10), entry('2026-03-01', 5), entry('2026-03-04', 8)]);

        expect(eur.granularity).toBe('day');
        expect(eur.buckets).toEqual([
            { key: '2026-03-01', total: 15 }, { key: '2026-03-02', total: 0 },
            { key: '2026-03-03', total: 0 }, { key: '2026-03-04', total: 8 },
        ]);
    });

    it('buckets by month, filling months without expenses with zero, for a longer span', () => {
        const [eur] = getVanLogSpendingByCurrency([entry('2026-01-15', 10), entry('2026-03-20', 7)]);

        expect(eur.granularity).toBe('month');
        expect(eur.buckets).toEqual([
            { key: '2026-01', total: 10 }, { key: '2026-02', total: 0 }, { key: '2026-03', total: 7 },
        ]);
    });

    it('compares two months even when little more than days apart, unless that range was chosen', () => {
        const entries = [entry('2026-02-25', 10), entry('2026-03-04', 7)];

        const [byMonth] = getVanLogSpendingByCurrency(entries);
        const [byDay] = getVanLogSpendingByCurrency(entries, { dateFrom: '2026-02-25', dateTo: '2026-03-04' });

        expect(byMonth.buckets).toEqual([{ key: '2026-02', total: 10 }, { key: '2026-03', total: 7 }]);
        expect(byDay.granularity).toBe('day');
    });

    it('keeps only the latest twelve months', () => {
        const [eur] = getVanLogSpendingByCurrency([entry('2024-01-15', 10), entry('2026-03-20', 7)]);

        expect(eur.buckets).toHaveLength(12);
        expect(eur.buckets.at(-1).key).toBe('2026-03');
    });

    it('exposes the largest bucket so a chart can scale against it', () => {
        const [eur] = getVanLogSpendingByCurrency([entry('2026-03-01', 10), entry('2026-03-02', 40)]);

        expect(eur.maxBucketTotal).toBe(40);
    });
});

describe('getVanLogBreakdownByCurrency', () => {
    it('gives each row its share of the total of its own currency, largest first', () => {
        const [eur] = getVanLogBreakdownByCurrency([
            { category: 'food', currency: 'EUR', total: 25 },
            { category: 'fuel', currency: 'EUR', total: 75 },
        ]);

        expect(eur.rows.map(({ category, share }) => [category, share])).toEqual([['fuel', 0.75], ['food', 0.25]]);
    });

    it('never mixes shares across currencies', () => {
        const groups = getVanLogBreakdownByCurrency([
            { category: 'fuel', currency: 'EUR', total: 50 },
            { category: 'fuel', currency: 'MAD', total: 500 },
        ]);

        expect(groups.map(({ currency, rows }) => [currency, rows[0].share])).toEqual([['EUR', 1], ['MAD', 1]]);
    });

    it('returns nothing for no rows', () => {
        expect(getVanLogBreakdownByCurrency([])).toEqual([]);
    });
});

describe('getVanLogFuelPriceTrend bars', () => {
    const fill = (entryDate, pricePerLiter) => ({ id: entryDate, category: 'fuel', entryDate, pricePerLiter, currency: 'EUR' });

    it('does not start the bars at zero, so a small price change stays visible', () => {
        const trend = getVanLogFuelPriceTrend([fill('2026-03-01', 1.55), fill('2026-03-02', 1.6), fill('2026-03-03', 1.62)]);

        const heights = trend.points.map((point) => point.heightPercent);
        expect(heights[2]).toBe(100);
        expect(heights[0]).toBeCloseTo(50, 5);
    });

    it('draws equal bars when the price never changed', () => {
        const trend = getVanLogFuelPriceTrend([fill('2026-03-01', 1.5), fill('2026-03-02', 1.5), fill('2026-03-03', 1.5)]);

        expect(trend.points.map((point) => point.heightPercent)).toEqual([100, 100, 100]);
    });

    it('reports the average and the latest price', () => {
        const trend = getVanLogFuelPriceTrend([fill('2026-03-01', 1.5), fill('2026-03-02', 1.6), fill('2026-03-03', 1.7)]);

        expect(trend.averagePrice).toBeCloseTo(1.6, 5);
        expect(trend.latestPrice).toBe(1.7);
    });
});

describe('getVanLogFuelEconomy', () => {
    // Regression: the litres of a fill-up written without the odometer were left out, and the
    // consumption came out lower than it was.
    it('gives no consumption when a fill-up between two readings has no reading', () => {
        const fuel = (entryDate, odometerKm) => ({ category: 'fuel', entryDate, odometerKm, amount: 80, pricePerLiter: 1.6, currency: 'EUR' });

        expect(getVanLogFuelEconomy([fuel('2026-03-01', 10000), fuel('2026-03-05', null), fuel('2026-03-09', 11000)])).toBeNull();
        expect(getVanLogFuelEconomy([fuel('2026-03-01', 10000), fuel('2026-03-09', 11000), fuel('2026-03-12', null)])).not.toBeNull();
    });

    const fillUp = (odometerKm, amount, pricePerLiter = 1.6, currency = 'EUR') => ({
        category: 'fuel', entryDate: '2026-03-01', odometerKm, amount, pricePerLiter, currency,
    });

    it('gives the km driven, the cost per km and the litres per 100 km from the odometer of the fill-ups', () => {
        const economy = getVanLogFuelEconomy([fillUp(10000, 80), fillUp(10500, 64), fillUp(11000, 56)]);

        expect(economy.km).toBe(1000);
        expect(economy.costPerKm).toBeCloseTo(0.12);
        expect(economy.liters).toBeCloseTo(75);
        expect(economy.litersPer100Km).toBeCloseTo(7.5);
        expect(economy.currency).toBe('EUR');
    });

    it('needs two fill-ups with a reading', () => {
        expect(getVanLogFuelEconomy([fillUp(10000, 80), { ...fillUp(null, 60) }])).toBeNull();
    });

    it('gives no cost per km when the fill-ups were paid in more than one currency', () => {
        const economy = getVanLogFuelEconomy([fillUp(10000, 80), fillUp(10400, 60), fillUp(10800, 500, 12, 'MAD')]);

        expect(economy.costPerKm).toBeNull();
        expect(economy.litersPer100Km).not.toBeNull();
    });

    it('gives no consumption when a fill-up has no price per litre', () => {
        expect(getVanLogFuelEconomy([fillUp(10000, 80), fillUp(10500, 64, null)]).litersPer100Km).toBeNull();
    });
});

// Regression: with expenses in two currencies there was no total at all, only one per currency.
describe('getVanLogCombinedTotal', () => {
    const summaries = [{ currency: 'EUR', total: 100 }, { currency: 'GBP', total: 50 }];
    const rates = { base: 'EUR', date: '2026-12-11', rates: { EUR: 1, GBP: 0.5 } };

    it('adds every currency up in the one of the rates', () => {
        expect(getVanLogCombinedTotal(summaries, rates)).toEqual({ currency: 'EUR', total: 200, date: '2026-12-11' });
    });

    it('gives nothing when a currency cannot be converted, rather than a total that leaves it out', () => {
        expect(getVanLogCombinedTotal([...summaries, { currency: 'MAD', total: 300 }], rates)).toBeNull();
    });

    it('gives nothing for a single currency, or without the rates', () => {
        expect(getVanLogCombinedTotal([summaries[0]], rates)).toBeNull();
        expect(getVanLogCombinedTotal(summaries, null)).toBeNull();
    });
});

describe('getVanLogStatsFromEntries', () => {
    const fuel = { id: 'e1', category: 'fuel', amount: 60, currency: 'EUR', entryDate: '2026-12-01', location: { country: 'Spain' }, itinerary: { id: 't1', title: 'Algarve' } };
    const food = { id: 'e2', category: 'food', amount: 20, currency: 'EUR', entryDate: '2026-12-03', location: { country: 'Portugal' }, itinerary: null };
    const ferry = { id: 'e3', category: 'transport', amount: 50, currency: 'GBP', entryDate: '2026-11-20', location: { country: 'Spain' }, itinerary: { id: 't1', title: 'Algarve' } };
    const water = { id: 'e4', category: 'water', amount: null, currency: null, entryDate: '2026-12-02', location: null, itinerary: null };
    const entries = [fuel, food, ferry, water];

    it('adds up one total per currency, never mixing euros and pounds', () => {
        const stats = getVanLogStatsFromEntries(entries, {});

        expect(stats.totalsByCurrency).toEqual(expect.arrayContaining([
            { currency: 'EUR', total: 80 },
            { currency: 'GBP', total: 50 },
        ]));
        expect(stats.totalsByCurrency).toHaveLength(2);
    });

    it('counts only the expenses in the chosen dates, as the server does', () => {
        const stats = getVanLogStatsFromEntries(entries, { dateFrom: '2026-12-01', dateTo: '2026-12-31' });

        expect(stats.totalsByCurrency).toEqual([{ currency: 'EUR', total: 80 }]);
    });

    it('breaks the spending down by category and currency, with how many and the last day', () => {
        const stats = getVanLogStatsFromEntries([fuel, { ...fuel, id: 'e5', amount: 40, entryDate: '2026-12-05' }], {});

        expect(stats.byCategory).toEqual([{ category: 'fuel', currency: 'EUR', total: 100, count: 2, lastDate: '2026-12-05' }]);
    });

    it('keeps listing every country while one is chosen, so its picker keeps its options', () => {
        const stats = getVanLogStatsFromEntries(entries, { country: 'Portugal' });

        expect(stats.byCountry.map(row => row.country)).toEqual(expect.arrayContaining(['Spain', 'Portugal']));
        expect(stats.totalsByCurrency).toEqual([{ currency: 'EUR', total: 20 }]);
    });

    it('totals each trip by currency, biggest first, leaving out expenses with no trip', () => {
        const stats = getVanLogStatsFromEntries(entries, {});

        expect(stats.byTrip).toEqual([
            { tripId: 't1', tripTitle: 'Algarve', currency: 'EUR', total: 60, count: 1 },
            { tripId: 't1', tripTitle: 'Algarve', currency: 'GBP', total: 50, count: 1 },
        ]);
    });

    it('lists the currencies in use, in order, whatever currency is chosen', () => {
        const stats = getVanLogStatsFromEntries(entries, { currency: 'GBP' });

        expect(stats.availableCurrencies).toEqual(['EUR', 'GBP']);
    });
});

describe('getVanLogMainCurrency', () => {
    it('picks the currency with the most expenses, whatever their amount', () => {
        const byCategory = [
            { category: 'fuel', currency: 'EUR', total: 300, count: 2 },
            { category: 'food', currency: 'CHF', total: 40, count: 2 },
            { category: 'parking', currency: 'CHF', total: 10, count: 1 },
        ];

        expect(getVanLogMainCurrency(byCategory)).toBe('CHF');
    });

    it('breaks a tie by the currency code, as the stats do', () => {
        const byCategory = [{ currency: 'GBP', count: 1 }, { currency: 'EUR', count: 1 }];

        expect(getVanLogMainCurrency(byCategory)).toBe('EUR');
    });

    it('has none without expenses', () => {
        expect(getVanLogMainCurrency([])).toBeNull();
        expect(getVanLogMainCurrency(undefined)).toBeNull();
    });
});
