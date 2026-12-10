import { IoCheckmark, IoRemove } from "react-icons/io5";
import { PLAN_COMPARISON } from "@tobeatraveller/shared";

// Free against Premium, feature by feature, with the free limits: the page
// used to list everything as Premium, when most of it is also free up to a
// limit.
const PlanComparison = ({ t }) => {
  const freeValue = (free) => {
    if (free === true) return <IoCheckmark className="subscription__compare-yes" aria-label={t("subscription.compareIncluded")} />;
    if (free === false) return <IoRemove className="subscription__compare-no" aria-label={t("subscription.compareNotIncluded")} />;
    return t("subscription.compareUpTo", { count: free });
  };

  return (
    <table className="subscription__compare">
      <thead>
        <tr>
          <th scope="col">{t("subscription.compareFeature")}</th>
          <th scope="col">{t("subscription.compareFree")}</th>
          <th scope="col" className="subscription__compare-premium">{t("subscription.comparePremium")}</th>
        </tr>
      </thead>
      <tbody>
        {PLAN_COMPARISON.map(({ id, titleKey, descriptionKey, free }) => (
          <tr key={id}>
            <th scope="row">
              <strong>{t(titleKey)}</strong>
              <span>{t(descriptionKey)}</span>
            </th>
            <td>{freeValue(free)}</td>
            <td className="subscription__compare-premium">
              {typeof free === "number"
                ? t("subscription.compareUnlimited")
                : <IoCheckmark className="subscription__compare-yes" aria-label={t("subscription.compareIncluded")} />}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export default PlanComparison;
