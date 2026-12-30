import { useId, useState } from "react";
import { IoChevronDownOutline, IoMoonOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { dayLeg, formatNumber, placeDirectionsUrl, tripDays } from "@tobeatraveller/shared";
import TripMap from "../../components/itineraries/map/TripMap";
import { useIsPhone } from "../../hooks/useScreen";
import { useNearViewport } from "../../hooks/useNearViewport";
import DayPills from "./DayPills";
import "./TripDays.scss";

const isOnMap = ({ place }) => Boolean(Number(place.latitude) && Number(place.longitude));

// `editPath` is where its owner changes the stops; nobody else has one.
const TripDays = ({ places, roads, editPath }) => {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const listId = useId();
  const days = tripDays(places);
  // Where there is room for all the headers at once, a long route opens on its first day. On a
  // phone the days are read one after another, with the pills to jump.
  const [openDays, setOpenDays] = useState(() => new Set(days.slice(0, 1).map(({ day }) => day)));

  if (days.length === 0) return null;

  const sectionId = (day) => `${listId}-day-${day}`;
  const toggleDay = (day) => setOpenDays((open) => {
    const next = new Set(open);
    if (!next.delete(day)) next.add(day);
    return next;
  });

  if (days.length === 1) {
    return (
      <section className="trip-days">
        <h2 className="itinerary__section-title">{t("itinerary.places")} ({places.length})</h2>
        <div className="trip-day"><DayContent tripDay={days[0]} roads={roads} editPath={editPath} /></div>
      </section>
    );
  }

  return (
    <section className="trip-days">
      <h2 className="itinerary__section-title">{t("itinerary.dayByDay")}</h2>
      {isPhone && <DayPills days={days.map(({ day }) => day)} sectionId={sectionId} />}
      {days.map((tripDay) => {
        const { day } = tripDay;
        const contentId = `${sectionId(day)}-content`;
        const isOpen = isPhone || openDays.has(day);
        return (
          <article key={day} id={sectionId(day)} className="trip-day">
            <h3 className="trip-day__heading">
              {isPhone ? <DayTitle tripDay={tripDay} /> : (
                <button type="button" className="trip-day__toggle" aria-expanded={isOpen} aria-controls={contentId} onClick={() => toggleDay(day)}>
                  <DayTitle tripDay={tripDay} />
                  <IoChevronDownOutline className="trip-day__chevron" aria-hidden="true" />
                </button>
              )}
            </h3>
            <div id={contentId} hidden={!isOpen}>{isOpen && <DayContent tripDay={tripDay} roads={roads} editPath={editPath} />}</div>
          </article>
        );
      })}
    </section>
  );
};

const DayTitle = ({ tripDay }) => {
  const { t, i18n } = useTranslation();
  const { day, stops, night, km } = tripDay;
  const facts = [
    km !== null && t("itinerary.aboutKm", { km: formatNumber(km, i18n.language) }),
    t("itinerary.stopCount", { count: stops.length }),
    night && t("itinerary.sleepAt", { place: night.place.name }),
  ].filter(Boolean).join(" · ");

  return (
    <span className="trip-day__titles">
      <span className="trip-day__name">
        <span className="trip-day__number">{t("itinerary.dayHeader", { n: day })}</span>{" "}
        <span className="trip-day__leg">{dayLeg(tripDay)}</span>
      </span>
      <span className="trip-day__facts">{facts}</span>
    </span>
  );
};

const DayContent = ({ tripDay: { stops, night }, roads, editPath }) => {
  const { t } = useTranslation();
  // A route may have as many maps as days: each is drawn on the way to it.
  const [mapRef, isMapNear] = useNearViewport();
  const hasMap = stops.some(isOnMap);

  return (
    <div className={`trip-day__content${hasMap ? " trip-day__content--with-map" : ""}`}>
      {hasMap && (
        <div ref={mapRef} className="trip-day__map">
          {isMapNear && <TripMap places={stops.map(({ place }) => place)} roads={stops.map(({ index }) => roads?.[index])} nightPlace={night?.place} isStill />}
        </div>
      )}
      <ol className="trip-day__places">
        {stops.map((stop, position) => {
          const { place } = stop;
          const isNight = stop === night;
          const directionsUrl = placeDirectionsUrl(place);
          return (
            <li key={stop.index} className={`place${isNight ? " place--night" : ""}`}>
              <span className="place__number" aria-hidden="true">{isNight ? <IoMoonOutline /> : position + 1}</span>
              <div className="place__body">
                {isNight && <span className="place__night-label">{t("itinerary.sleep")}</span>}
                <h4 className="place__name">{place.name}</h4>
                {place.description && <p className="place__description">{place.description}</p>}
                {place.address && <p className="place__address">{place.address}</p>}
                <div className="place__links">
                  {directionsUrl && (
                    <a className="place__link" href={directionsUrl} target="_blank" rel="noopener noreferrer" aria-label={`${t("itinerary.directions")}: ${place.name}`}>
                      {t("itinerary.directions")}
                    </a>
                  )}
                  {editPath && (
                    <Link to={editPath} className="place__link" aria-label={`${t("itinerary.changeStop")}: ${place.name}`}>
                      {t("itinerary.changeStop")}
                    </Link>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default TripDays;
