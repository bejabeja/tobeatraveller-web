import { IoChevronForward } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { formatAmount, formatCalendarDay, placeName } from "@tobeatraveller/shared";
import OfflineNotice from "../../components/offlineNotice/OfflineNotice";
import ToolHeader from "../../components/toolPage/ToolHeader";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useToolsSummary } from "../../hooks/useToolsSummary";
import { useVanStatus } from "../../hooks/useVanStatus";
import { useVanToday } from "../../hooks/useVanToday";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS } from "../../utils/analyticsEvents";
import { describeReminder } from "../../utils/describeReminder";
import { moneyText } from "../../utils/moneyText";
import { ROAD_TOOLS } from "../../utils/roadTools";
import "./Tools.scss";

const WHOLE_AMOUNT = { maximumFractionDigits: 0 };
const SHORT_DAY = { month: "short", day: "numeric" };

// Every tool with how it is today, so many visits end here. While its figure arrives it is
// undefined, and null when it can't be known: the tool can be opened all the same.
const Tools = () => {
  const { t, i18n } = useTranslation();
  usePageMeta({ title: t("nav.tools") });
  const language = i18n.language;
  const { loading, summary } = useVanToday();
  const { vehicleData, levels } = useVanStatus();
  const { lists, diaryEntries } = useToolsSummary();

  const spendingDetail = () => {
    if (loading) return undefined;
    const { monthTotals, monthCombinedTotal, allTotals, allCombinedTotal, allMainCurrency } = summary;
    if (!monthTotals || !allTotals) return null;
    if (allTotals.length === 0) return t("tools.noSpending");
    return t("tools.spending", {
      month: monthTotals.length > 0
        ? moneyText(monthTotals, monthCombinedTotal, language, WHOLE_AMOUNT)
        : formatAmount(0, allMainCurrency ?? allTotals[0].currency, language, WHOLE_AMOUNT),
      total: moneyText(allTotals, allCombinedTotal, language, WHOLE_AMOUNT),
    });
  };

  const waterText = () => {
    if (!levels) return null;
    if (levels.water == null) return t("tools.waterUnknown");
    return t("tools.waterLevel", { level: t(`vanLevels.step${levels.water}`, `${levels.water} %`) });
  };

  const suppliesDetail = () => {
    if (loading || levels === undefined) return undefined;
    const { shoppingCount } = summary;
    const shopping = shoppingCount === 0 ? t("vanToday.shoppingNothing") : t("vanToday.shoppingCount", { count: shoppingCount });
    return [shoppingCount === null ? null : shopping, waterText()].filter(Boolean).join(" · ");
  };

  const listsDetail = () => {
    if (!lists) return lists;
    if (lists.length === 0) return t("tools.noLists");
    const list = lists.find(({ itemCount, checkedCount }) => checkedCount < itemCount) ?? lists[0];
    return t("tools.listProgress", { name: list.name, checked: list.checkedCount, total: list.itemCount });
  };

  const diaryDetail = () => {
    if (!diaryEntries) return diaryEntries;
    const [lastEntry] = diaryEntries;
    if (!lastEntry) return t("tools.noDiary");
    const date = formatCalendarDay(lastEntry.entryDate, language, SHORT_DAY);
    const place = placeName(lastEntry.location);
    return place ? t("tools.lastEntryAt", { place, date }) : t("tools.lastEntry", { date });
  };

  const vanDetail = () => {
    if (!vehicleData) return vehicleData;
    const [reminder] = vehicleData.reminders ?? [];
    if (!reminder) return t(vehicleData.vehicle ? "tools.noReminders" : "tools.noVan");
    const { title, due } = describeReminder(reminder, t, language);
    return [title, due].filter(Boolean).join(" · ");
  };

  const details = {
    "/van-log": spendingDetail(),
    "/supplies": suppliesDetail(),
    "/packing-checklist": listsDetail(),
    "/life-diary": diaryDetail(),
    "/vehicle": vanDetail(),
  };

  return (
    <section className="tool-page section__container">
      <OfflineNotice />
      <ToolHeader title={t("nav.tools")} description={t("tools.purpose")} />
      <ul className="tools">
        {ROAD_TOOLS.map(({ to, Icon, labelKey }) => (
          <li key={to}>
            <Link to={to} className="tools__row" onClick={() => trackEvent(ANALYTICS_EVENTS.TOOL_OPENED_FROM_TAB_BAR, { tool: to })}>
              <span className="tools__icon" aria-hidden="true"><Icon /></span>
              <span className="tools__text">
                <strong className="tools__name">{t(labelKey)}</strong>
                {details[to] === undefined
                  ? <span className="skeleton skeleton--text tools__detail-skeleton" />
                  : details[to] && <span className="tools__detail">{details[to]}</span>}
              </span>
              <IoChevronForward className="tools__chevron" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default Tools;
