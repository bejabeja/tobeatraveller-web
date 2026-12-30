import { useState } from "react";
import { IoMoonOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { dayLeg, formatBudgetAmount, formatNumber, tripDays, tripTotalKm, placeName } from "@tobeatraveller/shared";
import { useNearViewport } from "../../hooks/useNearViewport";
import { useTripRoads } from "../../hooks/useTripRoads";
import TripMap from "../itineraries/map/TripMap";
import { useDayFacts } from "./useDayFacts";

const DayCard = ({ routeId, days }) => {
  const { t } = useTranslation();
  const dayFacts = useDayFacts();
  const [mapRef, isMapNear] = useNearViewport();
  const roads = useTripRoads(isMapNear ? routeId : null);
  const [chosenDay, setChosenDay] = useState(days[0].day);
  const tripDay = days.find(({ day }) => day === chosenDay) ?? days[0];
  const { day, stops, night } = tripDay;

  return (
    <div className="landing__day">
      <div ref={mapRef} className="landing__day-map">
        {isMapNear && <TripMap key={day} places={stops.map(({ place }) => place)} roads={stops.map(({ index }) => roads?.[index])} nightPlace={night?.place} isStill />}
      </div>
      <div className="landing__day-body">
        <div className="landing__days" role="group" aria-label={t("itinerary.goToDay")}>
          {days.map(({ day: n }) => (
            <button key={n} type="button" className="landing__day-pill" aria-pressed={n === day} onClick={() => setChosenDay(n)}>
              {t("itinerary.dayHeader", { n })}
            </button>
          ))}
        </div>
        <h3 className="landing__day-leg">{dayLeg(tripDay)}</h3>
        <p className="landing__small landing__facts">{dayFacts(tripDay)}</p>
        <ol className="landing__stops">
          {stops.filter((stop) => stop !== night).map(({ place, index }, position) => (
            <li key={index} className="landing__stop">
              <span className="landing__stop-number" aria-hidden="true">{position + 1}</span>
              <div>
                <strong className="landing__stop-name">{place.name}</strong>
                {place.description && <p className="landing__small">{place.description}</p>}
              </div>
            </li>
          ))}
        </ol>
        {night && (
          <div className="landing__night">
            <span className="landing__night-icon" aria-hidden="true"><IoMoonOutline /></span>
            <div>
              <p className="landing__label">{t("itinerary.sleep")}</p>
              <p className="landing__stop-name">{night.place.name}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// What a route is like inside, with a real one. Without it the page goes on to the tools.
const LandingDay = ({ route, isLoading }) => {
  const { t, i18n } = useTranslation();
  const days = tripDays(route?.places);
  if (!isLoading && days.length === 0) return null;

  const duration = route && t("itineraryForm.dayCount", { count: route.tripTotalDays });
  const totalKm = tripTotalKm(days);
  const budget = parseFloat(route?.budget);
  const figures = [
    { key: "duration", value: duration },
    { key: "distance", value: totalKm && t("itinerary.kmShort", { km: formatNumber(totalKm, i18n.language) }) },
    { key: "summarySpending", value: budget > 0 && formatBudgetAmount(budget, route.currency, i18n.language) },
  ].filter(({ value }) => value);

  return (
    <section className="landing__inside">
      <div className="landing__inside-intro">
        <h2 className="landing__heading">{t("landing.dayTitle")}</h2>
        {route && <p className="landing__lead">{t("landing.dayText", { place: placeName(route.location) || route.title, days: duration })}</p>}
        <dl className="landing__figures">
          {figures.map(({ key, value }) => (
            <div key={key}>
              <dt className="landing__small">{t(`itinerary.${key}`)}</dt>
              <dd className="landing__figure">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {route ? <DayCard key={route.id} routeId={route.id} days={days} /> : <div className="skeleton landing__day-skeleton" />}
      {route && <Link to={`/itinerary/${route.id}`} className="btn btn--secondary landing__see-route">{t("landing.seeRoute")}</Link>}
    </section>
  );
};

export default LandingDay;
