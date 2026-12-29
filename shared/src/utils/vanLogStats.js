import { formatCalendarDay } from './formatLocale.js';
import { localCalendarDay } from './nextTrip.js';
import { filterVanLogEntries } from '../offline/pendingChanges.js';

// Entries come back newest-first from the API, so grouping preserves that
// order both across months and within a month. Month names are in `language`.
export const groupVanLogEntriesByMonth = (entries, language) => {
    const groups = [];
    const byKey = new Map();

    for (const entry of entries) {
        const [year, month] = entry.entryDate.split('-');
        const key = `${year}-${month}`;
        let group = byKey.get(key);
        if (!group) {
            group = {
                key,
                label: formatCalendarDay(`${year}-${month}-01`, language, { year: 'numeric', month: 'long' }),
                total: 0,
                currency: undefined,
                entries: [],
            };
            byKey.set(key, group);
            groups.push(group);
        }
        addEntryToGroup(group, entry);
    }

    return groups;
};

// Only a single-currency group can be summed into one meaningful total; once
// a mismatch is found it stays unsummable for the rest of the group.
const addEntryToGroup = (group, entry) => {
    group.entries.push(entry);
    if (entry.amount == null) return;
    const currency = entry.currency || '';
    if (group.currency === undefined) group.currency = currency;
    group.total = (group.total === null || group.currency !== currency)
        ? null
        : group.total + entry.amount;
};

const NO_TRIP_GROUP_KEY = 'no-trip';

// Same order as the entries: trips appear by their most recent expense, and
// what isn't linked to any trip goes last, in a group with a null tripId, so
// a trip's own expenses never end up buried under loose ones.
export const groupVanLogEntriesByTrip = (entries) => {
    const groups = [];
    const byKey = new Map();

    for (const entry of entries) {
        const key = entry.itinerary?.id ?? NO_TRIP_GROUP_KEY;
        let group = byKey.get(key);
        if (!group) {
            group = {
                key,
                tripId: entry.itinerary?.id ?? null,
                title: entry.itinerary?.title ?? null,
                total: 0,
                currency: undefined,
                entries: [],
            };
            byKey.set(key, group);
            groups.push(group);
        }
        addEntryToGroup(group, entry);
    }

    return [...groups.filter((group) => group.tripId), ...groups.filter((group) => !group.tripId)];
};

// A single-currency price/liter series across fuel fill-ups, oldest first.
// Needs 3+ points: with only 1-2 fill-ups the chart is mostly empty space and
// reads as broken rather than as a trend.
export const getVanLogFuelPriceTrend = (entries) => {
    const fillUps = entries
        .filter((e) => e.category === 'fuel' && e.pricePerLiter != null)
        .slice()
        .sort((a, b) => a.entryDate.localeCompare(b.entryDate));
    if (fillUps.length < 3) return null;

    const currency = fillUps[0].currency || '';
    if (fillUps.some((p) => (p.currency || '') !== currency)) return null;

    const prices = fillUps.map((p) => p.pricePerLiter);
    const maxPrice = Math.max(...prices);
    const minPrice = Math.min(...prices);
    // Bars that start at zero make 1.55 and 1.62 look the same. The baseline
    // sits one price range under the cheapest fill-up, so the cheapest bar is
    // half the height of the dearest and any change stays visible.
    const baseline = Math.max(0, minPrice - (maxPrice - minPrice));
    const points = fillUps.map((fillUp) => ({
        ...fillUp,
        heightPercent: maxPrice === baseline ? 100 : ((fillUp.pricePerLiter - baseline) / (maxPrice - baseline)) * 100,
    }));

    return {
        points,
        currency,
        maxPrice,
        averagePrice: prices.reduce((sum, price) => sum + price, 0) / prices.length,
        latestPrice: prices.at(-1),
    };
};

// From the odometer of the fill-ups: the km between the lowest and the highest reading, and
// what went into the tank at every fill-up after the first, which is what those km used (a
// full tank each time). Only the fill-ups with a reading count, so one without it is missed.
export const getVanLogFuelEconomy = (entries) => {
    const readings = entries
        .filter((e) => e.category === 'fuel' && e.odometerKm != null && e.amount != null)
        .slice()
        .sort((a, b) => a.odometerKm - b.odometerKm);
    if (readings.length < 2) return null;

    const km = readings.at(-1).odometerKm - readings[0].odometerKm;
    if (km <= 0) return null;

    // A fill-up with no reading between the first and the last one also filled the tank: left
    // out, its litres would make the consumption look lower than it is.
    const firstDay = readings[0].entryDate;
    const lastDay = readings.at(-1).entryDate;
    const unreadFillUpBetween = entries.some((e) => e.category === 'fuel' && e.odometerKm == null
        && e.entryDate > firstDay && e.entryDate < lastDay);
    if (unreadFillUpBetween) return null;

    const refills = readings.slice(1);
    const currency = refills[0].currency || '';
    const oneCurrency = refills.every((refill) => (refill.currency || '') === currency);
    const allPriced = refills.every((refill) => refill.pricePerLiter > 0);
    const liters = allPriced ? refills.reduce((sum, refill) => sum + refill.amount / refill.pricePerLiter, 0) : null;
    return {
        km,
        liters,
        litersPer100Km: liters != null ? (liters / km) * 100 : null,
        costPerKm: oneCurrency ? refills.reduce((sum, refill) => sum + refill.amount, 0) / km : null,
        currency: oneCurrency ? currency : null,
    };
};

// Every total in the one currency the rates are for (getExchangeRates), or null when one of
// them cannot be converted: an estimate at today's rate, not what was paid.
const convertTotals = (totals, exchangeRates) => {
    if (!exchangeRates?.rates) return null;
    const { base, date, rates } = exchangeRates;
    let total = 0;
    for (const { currency, total: amount } of totals) {
        const rate = rates[currency];
        if (!rate) return null;
        total += amount / rate;
    }
    return { currency: base, total, date };
};

// Every currency's total in the one the rates are for, only when there is more than one.
export const getVanLogCombinedTotal = (summaries, exchangeRates) => (
    summaries.length < 2 ? null : convertTotals(summaries, exchangeRates)
);

// The currency most of these expenses are in (the same the stats put first): the one a
// total of several currencies is given in. byCategory rows carry how many expenses each has.
export const getVanLogMainCurrency = (byCategory = []) => {
    const counts = new Map();
    for (const row of byCategory) {
        if (row.currency == null) continue;
        counts.set(row.currency, (counts.get(row.currency) ?? 0) + (row.count ?? 0));
    }
    const [main] = [...counts.entries()].sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b));
    return main?.[0] ?? null;
};

const MILLISECONDS_PER_DAY = 86400000;
const DAILY_BUCKETS_MAX_DAYS = 31;
const MONTHLY_BUCKETS_MAX = 12;

const toDayNumber = (day) => {
    const [year, month, date] = day.slice(0, 10).split('-').map(Number);
    return Date.UTC(year, month - 1, date) / MILLISECONDS_PER_DAY;
};

const dayNumberToKey = (dayNumber) => new Date(dayNumber * MILLISECONDS_PER_DAY).toISOString().slice(0, 10);

const monthKeyAt = (offset, firstMonthIndex) => {
    const monthIndex = firstMonthIndex + offset;
    const year = Math.floor(monthIndex / 12);
    return `${year}-${String((monthIndex % 12) + 1).padStart(2, '0')}`;
};

// By day inside one month or a short range chosen on purpose; otherwise by month, so a few
// weeks across two months already compare one with the other.
const buildBuckets = (entries, firstDay, lastDay, days, isChosenRange) => {
    const isWithinOneMonth = firstDay.slice(0, 7) === lastDay.slice(0, 7);
    if (days <= DAILY_BUCKETS_MAX_DAYS && (isChosenRange || isWithinOneMonth)) {
        const totals = new Map();
        for (const entry of entries) totals.set(entry.entryDate.slice(0, 10), (totals.get(entry.entryDate.slice(0, 10)) ?? 0) + entry.amount);
        const buckets = [];
        for (let day = toDayNumber(firstDay); day <= toDayNumber(lastDay); day++) {
            const key = dayNumberToKey(day);
            buckets.push({ key, total: totals.get(key) ?? 0 });
        }
        return { granularity: 'day', buckets };
    }

    const totals = new Map();
    for (const entry of entries) {
        const key = entry.entryDate.slice(0, 7);
        totals.set(key, (totals.get(key) ?? 0) + entry.amount);
    }
    const monthIndexOf = (day) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;
    const firstMonthIndex = monthIndexOf(firstDay);
    const monthCount = monthIndexOf(lastDay) - firstMonthIndex + 1;
    const buckets = Array.from({ length: monthCount }, (_, offset) => {
        const key = monthKeyAt(offset, firstMonthIndex);
        return { key, total: totals.get(key) ?? 0 };
    });
    return { granularity: 'month', buckets: buckets.slice(-MONTHLY_BUCKETS_MAX) };
};

// Spending per currency, never added across them here (getVanLogCombinedTotal
// converts them). The chart spans from the first to the last expense, or the
// chosen date range; the daily average is over the days with some expense, so
// the weeks at home between two trips do not thin it out.
export const getVanLogSpendingByCurrency = (entries, { dateFrom, dateTo } = {}) => {
    const byCurrency = new Map();
    for (const entry of entries) {
        if (entry.amount == null) continue;
        const currency = entry.currency || '';
        if (!byCurrency.has(currency)) byCurrency.set(currency, []);
        byCurrency.get(currency).push(entry);
    }

    return [...byCurrency.entries()]
        .map(([currency, currencyEntries]) => {
            const days = currencyEntries.map((entry) => entry.entryDate.slice(0, 10)).sort();
            const firstDay = dateFrom || days[0];
            const lastDay = dateTo || days.at(-1);
            const spanDays = Math.max(1, toDayNumber(lastDay) - toDayNumber(firstDay) + 1);
            const total = currencyEntries.reduce((sum, entry) => sum + entry.amount, 0);
            const spendingDays = new Set(days).size;
            const { granularity, buckets } = buildBuckets(currencyEntries, firstDay, lastDay, spanDays, Boolean(dateFrom && dateTo));
            return {
                currency,
                total,
                count: currencyEntries.length,
                days: spanDays,
                spendingDays,
                averagePerDay: total / spendingDays,
                granularity,
                buckets,
                maxBucketTotal: Math.max(...buckets.map((bucket) => bucket.total)),
            };
        })
        .sort((a, b) => b.count - a.count || a.currency.localeCompare(b.currency));
};

// Groups breakdown rows (by category, country or trip) by currency and gives
// each its share of that currency's own total, so bars are only ever
// compared with amounts in the same currency (so currencies themselves are
// listed alphabetically, not by amount).
export const getVanLogBreakdownByCurrency = (rows) => {
    const byCurrency = new Map();
    for (const row of rows) {
        const currency = row.currency || '';
        if (!byCurrency.has(currency)) byCurrency.set(currency, []);
        byCurrency.get(currency).push(row);
    }

    return [...byCurrency.entries()]
        .map(([currency, currencyRows]) => {
            const total = currencyRows.reduce((sum, row) => sum + row.total, 0);
            return {
                currency,
                total,
                rows: currencyRows
                    .map((row) => ({ ...row, share: total > 0 ? row.total / total : 0 }))
                    .sort((a, b) => b.total - a.total),
            };
        })
        .sort((a, b) => a.currency.localeCompare(b.currency));
};

// Itineraries already carry a budget (set when the trip was planned), so this
// compares it against what Van Log logged for that trip instead of asking the
// user to keep a second budget just for expenses. Spend in other currencies is
// converted with `exchangeRates` from the trip's currency, as an estimate. Without
// them it is left out, and null when there is no spend in the trip's currency at
// all: "0 spent" there would be wrong, not imprecise. Null too with no trip or no budget.
export const getTripBudgetProgress = (trip, totalsByCurrency, exchangeRates = null) => {
    const budget = parseFloat(trip?.budget);
    if (!(budget > 0)) return null;

    const onlyTripCurrency = totalsByCurrency.every((total) => total.currency === trip.currency);
    const converted = !onlyTripCurrency && exchangeRates?.base === trip.currency
        ? convertTotals(totalsByCurrency, exchangeRates)
        : null;
    const spentInTripCurrency = totalsByCurrency.find((total) => total.currency === trip.currency);
    if (!converted && !spentInTripCurrency && totalsByCurrency.length > 0) return null;

    const spent = converted?.total ?? spentInTripCurrency?.total ?? 0;
    return {
        spent,
        budget,
        currency: trip.currency,
        estimated: Boolean(converted),
        isOver: spent > budget,
        overBy: Math.max(0, spent - budget),
        remaining: Math.max(0, budget - spent),
        fillPercent: Math.min(100, (spent / budget) * 100),
    };
};

const LAST_7_DAYS = 7;
const LAST_30_DAYS = 30;

// Ranges are computed against `now` on every call (not once at module load),
// so a session left open across midnight still offers the right days. Both
// ends are inclusive calendar days, so "last 7 days" is today plus the six
// before it.
export const getVanLogDateRangePresets = (now = new Date()) => {
    const daysBefore = (count) => {
        const date = new Date(now);
        date.setDate(now.getDate() - count);
        return localCalendarDay(date);
    };
    const today = localCalendarDay(now);
    return [
        { key: 'today', labelKey: 'vanLog.filterPresetToday', dateFrom: today, dateTo: today },
        { key: 'last7', labelKey: 'vanLog.filterPresetLast7Days', dateFrom: daysBefore(LAST_7_DAYS - 1), dateTo: today },
        { key: 'last30', labelKey: 'vanLog.filterPresetLast30Days', dateFrom: daysBefore(LAST_30_DAYS - 1), dateTo: today },
        { key: 'thisMonth', labelKey: 'vanLog.filterPresetThisMonth', dateFrom: localCalendarDay(new Date(now.getFullYear(), now.getMonth(), 1)), dateTo: today },
    ];
};

const byTotalDescending = (a, b) => b.total - a.total;

// Adds each entry to the row its key names, the way a SQL GROUP BY with SUM and COUNT would.
const groupTotals = (entries, keyOf, rowOf) => {
    const rows = new Map();
    for (const entry of entries) {
        const key = keyOf(entry);
        const row = rows.get(key) ?? { ...rowOf(entry), total: 0, count: 0 };
        row.total += Number(entry.amount ?? 0);
        row.count += 1;
        rows.set(key, row);
    }
    return [...rows.values()];
};

const entryTripId = (entry) => ('itineraryId' in entry ? entry.itineraryId : entry.itinerary?.id) ?? null;

// The same figures GET /van-logs/stats gives (see vanLogService.getStats), from a list kept on
// the device: offline, the totals still show. Like the server, the countries ignore the country
// filter, the trips the trip filter and the currencies the currency filter, so each picker keeps
// all its options. The free plan's usage needs the server, so it is left out.
export const getVanLogStatsFromEntries = (entries, filters = {}) => {
    const matching = filterVanLogEntries(entries, filters);
    const byCategory = groupTotals(
        matching,
        (entry) => `${entry.category}|${entry.currency}`,
        (entry) => ({ category: entry.category, currency: entry.currency ?? null, lastDate: null }),
    ).map((row) => ({
        ...row,
        lastDate: matching
            .filter((entry) => entry.category === row.category && (entry.currency ?? null) === row.currency)
            .map((entry) => (entry.entryDate ?? '').slice(0, 10))
            .sort()
            .at(-1) ?? null,
    }));
    const byCountry = groupTotals(
        filterVanLogEntries(entries, { ...filters, country: '' }).filter((entry) => entry.location?.country),
        (entry) => `${entry.location.country}|${entry.currency}`,
        (entry) => ({ country: entry.location.country, currency: entry.currency ?? null }),
    ).sort(byTotalDescending);
    const byTrip = groupTotals(
        filterVanLogEntries(entries, { ...filters, itineraryId: '' }).filter((entry) => entryTripId(entry)),
        (entry) => `${entryTripId(entry)}|${entry.currency}`,
        (entry) => ({ tripId: entryTripId(entry), tripTitle: entry.itinerary?.title ?? '', currency: entry.currency ?? null }),
    ).sort(byTotalDescending);
    const availableCurrencies = [...new Set(
        filterVanLogEntries(entries, { ...filters, currency: '' }).map((entry) => entry.currency).filter(Boolean)
    )].sort();
    const totalsByCurrency = groupTotals(
        byCategory.filter((row) => row.currency != null).map((row) => ({ currency: row.currency, amount: row.total })),
        (row) => row.currency,
        (row) => ({ currency: row.currency }),
    ).map(({ currency, total }) => ({ currency, total }));

    return { totalsByCurrency, byCategory, byCountry, byTrip, availableCurrencies, freeTierUsage: null };
};
