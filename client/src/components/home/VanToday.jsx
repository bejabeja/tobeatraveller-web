import { IoAddOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { formatAmount, formatTimeAgo } from "@tobeatraveller/shared";
import SectionHeader from "../sectionHeader/SectionHeader";
import { QUICK_ADD_STATE } from "../../hooks/useQuickAdd";
import { describeReminder } from "../../utils/describeReminder";
import { moneyText } from "../../utils/moneyText";
import "./VanToday.scss";

const LOADING_TEXT = "…";
const NAMES_SHOWN = 3;

const VanToday = ({ summary, vehicleData, levels }) => {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage;
  const { monthTotals, monthCombinedTotal, allTotals, allCombinedTotal, allMainCurrency, shoppingCount, shoppingNames } = summary;
  const unavailable = { value: t("vanToday.unavailable") };

  const monthFigure = () => {
    if (!monthTotals) return unavailable;
    const detail = allTotals?.length > 0 ? t("vanToday.inTotal", { amount: moneyText(allTotals, allCombinedTotal, language) }) : null;
    if (monthTotals.length > 0) return { value: moneyText(monthTotals, monthCombinedTotal, language), detail };
    return { value: detail ? formatAmount(0, allMainCurrency ?? allTotals[0].currency, language) : t("vanToday.monthNothing"), detail };
  };

  const shoppingFigure = () => {
    if (shoppingCount === null) return unavailable;
    if (shoppingCount === 0) return { value: t("vanToday.shoppingNothing") };
    return { value: t("vanToday.things", { count: shoppingCount }), detail: shoppingNames.slice(0, NAMES_SHOWN).join(", ") };
  };

  const waterFigure = () => {
    if (levels === undefined) return { value: LOADING_TEXT };
    if (levels === null) return unavailable;
    if (levels.water == null) return { value: t("vanToday.unknownLevel") };
    return {
      value: t(`vanLevels.step${levels.water}`, `${levels.water} %`),
      detail: levels.updatedAt && t("vanToday.updatedAgo", { ago: formatTimeAgo(t, levels.updatedAt) }),
    };
  };

  const reminderFigure = () => {
    if (vehicleData === undefined) return { value: LOADING_TEXT };
    if (vehicleData === null) return unavailable;
    // They come with the most urgent first.
    const [reminder] = vehicleData.reminders ?? [];
    if (!reminder) return { value: t("vanToday.noReminder"), detail: t("vanToday.addReminder"), state: QUICK_ADD_STATE };
    const { title, due, isUrgent } = describeReminder(reminder, t, language);
    return { value: title, detail: due, isUrgent };
  };

  const figures = [
    { to: "/van-log", label: t("vanToday.monthTitle"), ...monthFigure() },
    { to: "/supplies", label: t("vanToday.toBuyTitle"), ...shoppingFigure() },
    { to: "/supplies", label: t("vanLevels.water"), ...waterFigure() },
    { to: "/vehicle", label: t("vanToday.nextReminder"), ...reminderFigure() },
  ];

  return (
    <section className="van-today" aria-labelledby="van-today-title">
      <SectionHeader title={t("vanToday.title")} titleId="van-today-title">
        <Link to="/van-log" state={QUICK_ADD_STATE} className="btn btn--secondary btn--sm van-today__add" aria-label={t("vanToday.addExpense")}>
          <IoAddOutline aria-hidden="true" /> {t("vanToday.expense")}
        </Link>
      </SectionHeader>

      <div className="van-today__figures">
        {figures.map(({ to, state, label, value, detail, isUrgent }) => (
          <Link key={label} to={to} state={state} className={`van-today__figure${isUrgent ? " van-today__figure--urgent" : ""}`}>
            <span className="van-today__label">{label}</span>
            <strong className="van-today__value" data-private>{value}</strong>
            {detail && <span className="van-today__detail" data-private>{detail}</span>}
          </Link>
        ))}
      </div>
    </section>
  );
};

export default VanToday;
