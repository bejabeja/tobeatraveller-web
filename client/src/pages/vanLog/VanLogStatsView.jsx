import { useTranslation } from "react-i18next";
import { LuDollarSign } from "react-icons/lu";
import {
  formatAmount, formatBudgetAmount, formatCalendarDay, formatNumber, getTripBudgetProgress, getVanLogBreakdownByCurrency,
  getVanLogCombinedTotal, getVanLogFuelEconomy, getVanLogFuelPriceTrend, getVanLogSpendingByCurrency,
} from "@tobeatraveller/shared";
import { useExchangeRates } from "../../hooks/useExchangeRates";
import EmptyState from "../../components/emptyState/EmptyState";
import { SHORT_DAY } from "./vanLogDates";
import { percentOfHighest } from "./percentOfHighest";
import { CategoryRanking, RankedRow } from "./VanLogRanking";
import "./VanLogStatsView.scss";

const DAY_NUMBER = { day: "numeric" };
const SHORT_MONTH = { month: "short" };
const TWO_DECIMALS = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
const THREE_DECIMALS = { minimumFractionDigits: 3, maximumFractionDigits: 3 };
const LABEL_EVERY_NTH_DAY = 5;
const LABEL_ALL_BARS_UP_TO = 12;
const WHOLE_AMOUNT = { maximumFractionDigits: 0 };

const bucketLabel = (bucket, index, granularity, language) => {
  if (granularity === "month") return formatCalendarDay(`${bucket.key}-01`, language, SHORT_MONTH);
  return formatCalendarDay(bucket.key, language, index === 0 ? SHORT_DAY : DAY_NUMBER);
};

const SpendingChart = ({ summary, language, t }) => {
  const { buckets, granularity, maxBucketTotal, currency } = summary;
  const lastIndex = buckets.length - 1;
  const title = t(granularity === "month" ? "vanLog.groupByMonth" : "vanLog.byDay");
  return (
    <div className="van-log-stats__block">
      <h2 className="van-log-stats__block-title">{title}</h2>
      <div className="van-log-stats__chart" role="img" aria-label={title}>
        {buckets.map((bucket, index) => {
          const heightPercent = maxBucketTotal > 0 ? (bucket.total / maxBucketTotal) * 100 : 0;
          const showLabel = buckets.length <= LABEL_ALL_BARS_UP_TO || index % LABEL_EVERY_NTH_DAY === 0 || index === lastIndex;
          return (
            <div
              key={bucket.key}
              className="van-log-stats__chart-col"
              title={`${bucketLabel(bucket, 0, granularity, language)}: ${formatAmount(bucket.total, currency, language)}`}
            >
              <div className="van-log-stats__chart-track">
                {bucket.total > 0 && buckets.length <= LABEL_ALL_BARS_UP_TO && (
                  <span className="van-log-stats__chart-value">{formatAmount(bucket.total, currency, language, WHOLE_AMOUNT)}</span>
                )}
                {bucket.total > 0 && <div className={`van-log-stats__chart-bar${bucket.total === maxBucketTotal ? " van-log-stats__chart-bar--highest" : ""}`} style={{ height: `${heightPercent}%` }} />}
              </div>
              <span className="van-log-stats__chart-label">{showLabel ? bucketLabel(bucket, index, granularity, language) : ""}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const FuelTrend = ({ fuelTrend, language, t }) => (
  <div className="van-log-stats__block">
    <h2 className="van-log-stats__block-title">{t("vanLog.fuelPriceTrend")} ({fuelTrend.currency}/L)</h2>
    <p className="van-log-stats__fuel-summary">
      {t("vanLog.fuelPriceAverage")} <strong>{formatNumber(fuelTrend.averagePrice, language, THREE_DECIMALS)}</strong>
      {" · "}
      {t("vanLog.fuelPriceLatest")} <strong>{formatNumber(fuelTrend.latestPrice, language, THREE_DECIMALS)}</strong>
    </p>
    <div className="van-log-stats__fuel-chart">
      {fuelTrend.points.map((point) => (
        <div
          key={point.id}
          className="van-log-stats__fuel-col"
          title={`${formatCalendarDay(point.entryDate, language, SHORT_DAY)} · ${formatNumber(point.pricePerLiter, language, THREE_DECIMALS)} ${fuelTrend.currency}/L`}
        >
          <span className="van-log-stats__fuel-value">{formatNumber(point.pricePerLiter, language, TWO_DECIMALS)}</span>
          <div className="van-log-stats__fuel-track">
            <div className="van-log-stats__fuel-bar" style={{ height: `${point.heightPercent}%` }} />
          </div>
          <span className="van-log-stats__fuel-date">{formatCalendarDay(point.entryDate, language, SHORT_DAY)}</span>
        </div>
      ))}
    </div>
  </div>
);

const ONE_DECIMAL = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
const WHOLE_KM = { maximumFractionDigits: 0 };

const FuelEconomy = ({ economy, language, t }) => (
  <div className="van-log-stats__block">
    <h2 className="van-log-stats__block-title">{t("vanLog.fuelEconomyTitle")}</h2>
    <div className="van-log-stats__kpis">
      <div className="van-log-stats__kpi">
        <span className="van-log-stats__kpi-label">{t("vanLog.fuelEconomyKm")}</span>
        <strong className="van-log-stats__kpi-value">{formatNumber(economy.km, language, WHOLE_KM)}</strong>
      </div>
      {economy.litersPer100Km != null && (
        <div className="van-log-stats__kpi">
          <span className="van-log-stats__kpi-label">{t("vanLog.fuelEconomyConsumption")}</span>
          <strong className="van-log-stats__kpi-value">{formatNumber(economy.litersPer100Km, language, ONE_DECIMAL)}</strong>
        </div>
      )}
      {economy.costPerKm != null && (
        <div className="van-log-stats__kpi">
          <span className="van-log-stats__kpi-label">{t("vanLog.fuelEconomyCostPerKm")}</span>
          <strong className="van-log-stats__kpi-value">{formatAmount(economy.costPerKm, economy.currency, language, THREE_DECIMALS)}</strong>
        </div>
      )}
    </div>
  </div>
);

const VanLogStatsView = ({ entries, stats, filters, myItineraries, language, categoryLabel }) => {
  const { t } = useTranslation();
  const summaries = getVanLogSpendingByCurrency(entries, { dateFrom: filters.dateFrom, dateTo: filters.dateTo });
  // The currency most expenses are in; only asked for when there is another to convert.
  const mainCurrency = summaries.length > 1 ? summaries[0].currency : null;
  const exchangeRates = useExchangeRates(mainCurrency);
  if (!stats || summaries.length === 0) {
    return <EmptyState Icon={LuDollarSign} text={t("vanLog.noStatsYet")} />;
  }

  // byCountry ignores the country filter on purpose (see vanLogService.getStats),
  // so it is narrowed back down here before it is ranked.
  const countryRows = (stats.byCountry ?? []).filter(
    (row) => !filters.country || row.country.toLowerCase() === filters.country.toLowerCase()
  );
  const tripRows = (stats.byTrip ?? []).filter((row) => !filters.itineraryId || row.tripId === filters.itineraryId);
  const categoryGroups = getVanLogBreakdownByCurrency(stats.byCategory ?? []);
  const countryGroups = getVanLogBreakdownByCurrency(countryRows);
  const tripGroups = getVanLogBreakdownByCurrency(tripRows);
  const rowsOf = (groups, currency) => groups.find((group) => group.currency === currency)?.rows ?? [];
  const fuelTrend = getVanLogFuelPriceTrend(entries);
  const fuelEconomy = getVanLogFuelEconomy(entries);
  const combinedTotal = getVanLogCombinedTotal(summaries, exchangeRates);
  const showCurrencyHeading = summaries.length > 1;

  return (
    <div className="van-log-stats">
      {combinedTotal && (
        <div className="van-log-stats__block">
          <div className="van-log-stats__kpi">
            <span className="van-log-stats__kpi-label">{t("vanLog.combinedTotal", { currency: combinedTotal.currency })}</span>
            <strong className="van-log-stats__kpi-value">≈ {formatAmount(combinedTotal.total, combinedTotal.currency, language)}</strong>
          </div>
          <p className="van-log-stats__fuel-summary">
            {t("vanLog.combinedTotalNote", { date: formatCalendarDay(combinedTotal.date, language, SHORT_DAY) })}
          </p>
        </div>
      )}

      {summaries.map((summary) => {
        const { currency } = summary;
        const categories = rowsOf(categoryGroups, currency);
        const countries = rowsOf(countryGroups, currency);
        const trips = rowsOf(tripGroups, currency);
        const hasChart = summary.buckets.length > 1;
        return (
          <section key={currency || "none"} className="van-log-stats__section">
            {showCurrencyHeading && <h3 className="van-log-stats__currency">{currency || "-"}</h3>}

            <div className={hasChart ? "tool-columns" : undefined}>
              {hasChart && (
                <div className="tool-columns__main">
                  <SpendingChart summary={summary} language={language} t={t} />
                </div>
              )}
              <div className={hasChart ? "tool-columns__side" : "tool-page"}>
                {categories.length > 0 && (
                  <CategoryRanking rows={categories} currency={currency} categoryLabel={categoryLabel} language={language} />
                )}

                {trips.length > 0 && (
                  <div className="van-log-stats__block">
                    <h2 className="van-log-stats__block-title">{t("vanLog.byTrip")}</h2>
                    <ul className="van-log-stats__rows">
                      {trips.map((row) => {
                        const trip = (myItineraries ?? []).find((candidate) => candidate.id === row.tripId);
                        const budget = getTripBudgetProgress(trip, [{ currency, total: row.total }]);
                        return (
                          <RankedRow
                            key={row.tripId}
                            label={row.tripTitle}
                            amountLabel={formatAmount(row.total, currency, language)}
                            fillPercent={budget ? budget.fillPercent : percentOfHighest(row, trips)}
                            isOver={budget?.isOver}
                            note={budget && (
                              <span className={`van-log-stats__row-note${budget.isOver ? " van-log-stats__row-note--over" : ""}`}>
                                {t("vanLog.budgetProgressValue", {
                                  spent: formatAmount(budget.spent, currency, language),
                                  budget: formatBudgetAmount(budget.budget, currency, language),
                                })}
                              </span>
                            )}
                          />
                        );
                      })}
                    </ul>
                  </div>
                )}

                {countries.length > 0 && (
                  <div className="van-log-stats__block">
                    <h2 className="van-log-stats__block-title">{t("vanLog.byCountry")}</h2>
                    <ul className="van-log-stats__rows">
                      {countries.map((row) => (
                        <RankedRow
                          key={row.country}
                          label={row.country}
                          amountLabel={formatAmount(row.total, currency, language)}
                          fillPercent={percentOfHighest(row, countries)}
                        />
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })}

      {fuelEconomy && <FuelEconomy economy={fuelEconomy} language={language} t={t} />}
      {fuelTrend && <FuelTrend fuelTrend={fuelTrend} language={language} t={t} />}
    </div>
  );
};

export default VanLogStatsView;
