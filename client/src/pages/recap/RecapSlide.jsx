import { countryName, formatAmount, formatCalendarDay, formatNumber } from "@tobeatraveller/shared";
import { Link } from "react-router-dom";
import BrandMark from "../../components/brandMark/BrandMark";
import { STORY_SLIDES } from "../../utils/recapStory";

const MAX_COUNTRIES = 12;
const NO_DECIMALS = { maximumFractionDigits: 0 };
const MOMENT_DATE = { day: "numeric", month: "short" };

const Figure = ({ label, value, children }) => (
  <>
    <h2 className="recap__label">{label}</h2>
    <p className="recap__figure">{value}</p>
    {children}
  </>
);

const Cover = ({ recap, owner, language, t }) => {
  const figures = [
    ["recap.statDays", recap.daysOnRoad],
    ["recap.statTrips", recap.trips.count],
    ["recap.statCountries", recap.countries.codes.length],
  ].filter(([, count]) => count > 0).map(([key, count]) => `${count} ${t(key, { count })}`);

  return (
    <>
      <BrandMark className="recap__mark" />
      <p className="recap__handle">@{owner.username}</p>
      <h1 className="recap__title">{t("recap.title", { year: recap.year })}</h1>
      <p className="recap__text">
        {figures.length > 0 && `${new Intl.ListFormat(language).format(figures)}. `}
        {t("recap.tapToSee")}
      </p>
    </>
  );
};

const Countries = ({ countries, language, t }) => {
  const { codes, newCodes, top } = countries;
  const hiddenCount = codes.length - MAX_COUNTRIES;
  return (
    <Figure label={t("recap.statCountries", { count: codes.length })} value={codes.length}>
      {newCodes.length > 0 && <p className="recap__text">{t("recap.countriesNew", { count: newCodes.length })}</p>}
      {top && (
        <p className="recap__text">
          {t("recap.countriesTop", { country: countryName(top.code, language), days: t("recap.days", { count: top.days }) })}
        </p>
      )}
      <ul className="recap__chips">
        {codes.slice(0, MAX_COUNTRIES).map((code) => <li key={code}>{countryName(code, language)}</li>)}
        {hiddenCount > 0 && <li>{t("passport.moreCountries", { count: hiddenCount })}</li>}
      </ul>
    </Figure>
  );
};

const Moment = ({ moment, language, t }) => (
  <>
    <h2 className="recap__label">{t("recap.momentLabel")}</h2>
    <blockquote className="recap__quote">{moment.text}</blockquote>
    <p className="recap__note">{[moment.place, formatCalendarDay(moment.date, language, MOMENT_DATE)].filter(Boolean).join(" · ")}</p>
  </>
);

const Spending = ({ spending, language, t }) => {
  const [main, ...others] = spending;
  const amountOf = ({ total, currency }) => formatAmount(total, currency, language, NO_DECIMALS);
  return (
    <Figure label={t("recap.spendingLabel")} value={amountOf(main)}>
      {others.length > 0 && <p className="recap__text">+ {others.map(amountOf).join(" + ")}</p>}
      <p className="recap__text">{t("recap.spendingText", { category: t(`vanLog.category.${main.topCategory}`) })}</p>
    </Figure>
  );
};

const Stamps = ({ stamps, t }) => (
  <Figure label={t("passport.stampsTitle")} value={t("recap.stampsFigure", { earned: stamps.earnedCount, total: stamps.totalCount })}>
    {stamps.nextGoal && (
      <p className="recap__text">
        {t(`badges.nextTip.${stamps.nextGoal.family}`, { count: stamps.nextGoal.remaining, next: t(`badges.${stamps.nextGoal.badgeId}.name`) })}
      </p>
    )}
  </Figure>
);

const RecapSlide = ({ slide, recap, stamps, owner, language, t }) => {
  switch (slide) {
    case STORY_SLIDES.COVER:
      return <Cover recap={recap} owner={owner} language={language} t={t} />;
    case STORY_SLIDES.DAYS:
      return (
        <Figure label={t("recap.statDays", { count: recap.daysOnRoad })} value={recap.daysOnRoad}>
          <p className="recap__text">{t("recap.daysSubtitle")}</p>
        </Figure>
      );
    case STORY_SLIDES.COUNTRIES:
      return <Countries countries={recap.countries} language={language} t={t} />;
    case STORY_SLIDES.KILOMETERS:
      return (
        <Figure label={t("recap.kilometersLabel")} value={formatNumber(recap.vanLog.kilometers, language)}>
          <p className="recap__text">{t("recap.kilometersText")}</p>
        </Figure>
      );
    case STORY_SLIDES.MOMENT:
      return <Moment moment={recap.bestMoment} language={language} t={t} />;
    case STORY_SLIDES.SPENDING:
      return <Spending spending={recap.spending} language={language} t={t} />;
    case STORY_SLIDES.STAMPS:
      return <Stamps stamps={stamps} t={t} />;
    case STORY_SLIDES.EMPTY:
      return (
        <>
          <p className="recap__text">{t("recap.empty", { year: recap.year })}</p>
          <Link to="/create-itinerary" className="btn btn--primary">{t("itinerary.planWithAIGo")}</Link>
        </>
      );
    default:
      return null;
  }
};

export default RecapSlide;
