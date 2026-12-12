import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { IoBatteryHalfOutline, IoFlameOutline, IoWaterOutline } from "react-icons/io5";
import { formatCalendarDay, isNetworkError, localCalendarDay, userFacingError } from "@tobeatraveller/shared";
import { loadKeepingCopy } from "../../offline/keptCopy";
import { getVanLevels, updateVanLevels } from "../../services/vanLevels";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { cacheSet, vanLevelsCacheKey } from "../../utils/offlineCache";
import "./VanLevels.scss";

const LEVELS = [
  { key: "water", Icon: IoWaterOutline },
  { key: "gas", Icon: IoFlameOutline },
  { key: "battery", Icon: IoBatteryHalfOutline },
];
// Quarters: what can be told at a glance from a gauge or by lifting the bottle.
const STEPS = [0, 25, 50, 75, 100];

// How full the water tank, the gas bottle and the leisure battery are, as the person last said:
// one tap on a quarter saves it. Without a connection, the last levels seen are shown.
const VanLevels = () => {
  const { t, i18n } = useTranslation();
  const userId = useSelector(selectAuthUser)?.id;
  const [levels, setLevels] = useState(null);

  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    loadKeepingCopy(vanLevelsCacheKey(userId), getVanLevels)
      .then((loaded) => { if (!cancelled) setLevels(loaded); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [userId]);

  if (!levels) return null;

  const saveLevel = async (key, value) => {
    const before = levels;
    setLevels({ ...levels, [key]: value });
    try {
      const saved = await updateVanLevels({ [key]: value });
      setLevels(saved);
      cacheSet(vanLevelsCacheKey(userId), saved);
    } catch (err) {
      setLevels(before);
      toast.error(isNetworkError(err) ? t("vanLevels.needsConnection") : userFacingError(t, err, t("vanLevels.saveError")));
    }
  };

  return (
    <section className="van-levels" aria-labelledby="van-levels-title">
      <div className="van-levels__header">
        <h2 id="van-levels-title" className="van-levels__title">{t("vanLevels.title")}</h2>
        {levels.updatedAt && (
          <small className="van-levels__updated">
            {t("vanLevels.updatedOn", { date: formatCalendarDay(localCalendarDay(new Date(levels.updatedAt)), i18n.language) })}
          </small>
        )}
      </div>
      <ul className="van-levels__list">
        {LEVELS.map(({ key, Icon }) => {
          const value = levels[key];
          const levelName = t(`vanLevels.${key}`);
          return (
            <li key={key} className="van-levels__row">
              <span className="van-levels__name">
                <Icon aria-hidden="true" /> {levelName}
              </span>
              <span className="van-levels__value">{value == null ? t("vanLevels.unknown") : t(`vanLevels.step${value}`, `${value} %`)}</span>
              <div className="van-levels__steps" role="group" aria-label={levelName}>
                {STEPS.map((step) => (
                  <button
                    key={step}
                    type="button"
                    className={`van-levels__step${value != null && step <= value ? " van-levels__step--filled" : ""}`}
                    aria-pressed={value === step}
                    aria-label={t("vanLevels.setTo", { level: levelName, value: t(`vanLevels.step${step}`) })}
                    title={t(`vanLevels.step${step}`)}
                    onClick={() => saveLevel(key, step)}
                  />
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default VanLevels;
