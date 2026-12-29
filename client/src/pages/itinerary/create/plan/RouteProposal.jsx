import { useTranslation } from "react-i18next";
import { IoMoonOutline } from "react-icons/io5";
import { formatNumber, tripDays } from "@tobeatraveller/shared";
import TripMap from "../../../../components/itineraries/map/TripMap";
import Notice from "../../../../components/notice/Notice";
import "../../../../components/toolPage/ToolPage.scss";
import { useIsPhone } from "../../../../hooks/useScreen";
import { asTripPlace } from "./asTripPlace";
import { dayLeg } from "../../../../utils/dayLeg";

// The route the AI made, to be read whole before keeping it.
const RouteProposal = ({ title, places, onChangePlace, onMakeAnother, onSave, isSaving }) => {
  const { t, i18n } = useTranslation();
  const isPhone = useIsPhone();
  const tripPlaces = places.map(asTripPlace);
  const days = tripDays(tripPlaces);

  return (
    <form className="route-proposal" onSubmit={onSave} noValidate>
      <div className="route-proposal__top">
        <span className="route-proposal__ready">{t("planTrip.ready")}</span>
        {isPhone && <button type="button" className="btn btn--link" onClick={onMakeAnother} disabled={isSaving}>{t("planTrip.another")}</button>}
      </div>
      <h1 className="plan-trip-page__title" tabIndex={-1}>{title}</h1>
      <p className="route-proposal__facts">
        {t("itineraryForm.dayCount", { count: days.length })} · {t("itinerary.stopCount", { count: places.length })}
        {places.length > 1 && <> · {t("planTrip.fromTo", { from: places[0].infoPlace.name, to: places.at(-1).infoPlace.name })}</>}
      </p>
      <div className="tool-columns">
        <div className="tool-columns__main">
          <Notice kind="warning">{t("planTrip.review")}</Notice>
          {days.map((tripDay) => (
            <section key={tripDay.day} className="route-proposal__day">
              <div className="route-proposal__day-header">
                <h2 className="route-proposal__day-title">
                  <span className="route-proposal__day-number">{t("itinerary.dayHeader", { n: tripDay.day })}</span> {dayLeg(tripDay)}
                </h2>
                {tripDay.km !== null && (
                  <span className="route-proposal__km">{t("itinerary.aboutKm", { km: formatNumber(tripDay.km, i18n.language) })}</span>
                )}
              </div>
              <ol className="route-proposal__places">
                {tripDay.stops.map((stop, position) => {
                  const isNight = stop === tripDay.night;
                  return (
                    <li key={stop.index} className={`route-proposal__place${isNight ? " route-proposal__place--night" : ""}`}>
                      {isNight
                        ? <IoMoonOutline className="route-proposal__night-icon" aria-label={t("itinerary.sleep")} />
                        : <span className="stop-number" aria-hidden="true">{position + 1}</span>}
                      <span className="route-proposal__place-body">
                        <span className="route-proposal__place-name">{stop.place.name}</span>
                        {stop.place.description && <span className="route-proposal__place-text">{stop.place.description}</span>}
                      </span>
                      <button
                        type="button"
                        className="btn btn--link"
                        onClick={() => onChangePlace(stop.index)}
                        aria-label={t("planTrip.changePlace", { place: stop.place.name })}
                        disabled={isSaving}
                      >
                        {t("planTrip.change")}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
        <div className="tool-columns__side">
          {!isPhone && <TripMap places={tripPlaces} />}
          <div className="plan-trip-page__footer">
            {!isPhone && <button type="button" className="btn btn--secondary" onClick={onMakeAnother} disabled={isSaving}>{t("planTrip.another")}</button>}
            <button type="submit" className="btn btn--primary" disabled={isSaving} aria-busy={isSaving}>{t("planTrip.save")}</button>
          </div>
        </div>
      </div>
    </form>
  );
};

export default RouteProposal;
