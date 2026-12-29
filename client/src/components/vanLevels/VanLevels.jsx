import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { IoBatteryHalfOutline, IoCloseOutline, IoFlameOutline, IoWaterOutline } from "react-icons/io5";
import { isNetworkError, userFacingError } from "@tobeatraveller/shared";
import { loadKeepingCopy } from "../../offline/keptCopy";
import { getVanLevels, updateVanLevels } from "../../services/vanLevels";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { cacheGet, cacheSet, vanLevelsCacheKey } from "../../utils/offlineCache";
import "./VanLevels.scss";

const LEVELS = [
  { key: "water", Icon: IoWaterOutline },
  { key: "gas", Icon: IoFlameOutline },
  { key: "battery", Icon: IoBatteryHalfOutline },
];
// Quarters: what can be told at a glance from a gauge or by lifting the bottle.
const QUARTERS = [25, 50, 75, 100];
const EMPTY = 0;

// How full the water tank, the gas bottle and the leisure battery are, as the person last said:
// one tap on a quarter, or on empty, saves it, and the cross says it is not known any more. Without a connection, the last levels seen are shown.
const VanLevels = () => {
  const { t } = useTranslation();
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
    const before = levels[key];
    setLevels((current) => ({ ...current, [key]: value }));
    try {
      const saved = await updateVanLevels({ [key]: value });
      // Only this level: the answer may not have another one tapped right after.
      const cacheKey = vanLevelsCacheKey(userId);
      cacheSet(cacheKey, { ...saved, ...cacheGet(cacheKey), [key]: saved[key], updatedAt: saved.updatedAt });
    } catch (err) {
      setLevels((current) => (current[key] === value ? { ...current, [key]: before } : current));
      toast.error(isNetworkError(err) ? t("vanLevels.needsConnection") : userFacingError(t, err, t("vanLevels.saveError")));
    }
  };

  return (
    <section className="van-levels" aria-labelledby="van-levels-title">
      <h2 id="van-levels-title" className="van-levels__title">{t("vanLevels.title")}</h2>
      <ul className="van-levels__list">
        {LEVELS.map(({ key, Icon }) => {
          const value = levels[key];
          const levelName = t(`vanLevels.${key}`);
          return (
            <li key={key} className="van-levels__row">
              <span className="van-levels__name">
                <Icon aria-hidden="true" /> {levelName}
              </span>
              <span className="van-levels__set">
                <span data-private className={`van-levels__value${value == null ? "" : " van-levels__value--known"}`}>{value == null ? t("vanLevels.unknown") : t(`vanLevels.step${value}`, `${value} %`)}</span>
                {value != null && (
                  <button type="button" className="van-levels__clear" aria-label={t("vanLevels.clear", { level: levelName })} onClick={() => saveLevel(key, null)}>
                    <IoCloseOutline aria-hidden="true" />
                  </button>
                )}
              </span>
              <div className="van-levels__steps" role="group" aria-label={levelName}>
                <button
                  type="button"
                  className="van-levels__empty"
                  aria-pressed={value === EMPTY}
                  aria-label={t("vanLevels.setTo", { level: levelName, value: t("vanLevels.step0") })}
                  onClick={() => saveLevel(key, EMPTY)}
                >
                  <span>{t("vanLevels.step0")}</span>
                </button>
                {QUARTERS.map((step) => (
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
