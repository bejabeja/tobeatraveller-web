import { useState } from "react";
import { IoLockClosedOutline } from "react-icons/io5";
import { countryName } from "@tobeatraveller/shared";

// However many there are, the stamps stay close.
const VISIBLE_COUNTRIES = 12;

const CountryNames = ({ countries, language, t }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const isLong = countries.length > VISIBLE_COUNTRIES;
  const shown = isExpanded ? countries : countries.slice(0, VISIBLE_COUNTRIES);

  return (
    <div>
      <ul className="passport__countries">
        {shown.map(({ code, isPrivate }) => (
          <li key={code}>
            {countryName(code, language)}
            {isPrivate && <span role="img" aria-label={t("badges.onlyYou")}><IoLockClosedOutline aria-hidden="true" /></span>}
          </li>
        ))}
      </ul>
      {isLong && (
        <button type="button" className="btn btn--link passport__more" onClick={() => setIsExpanded(!isExpanded)} aria-expanded={isExpanded}>
          {isExpanded ? t("passport.showFewerCountries") : t("passport.showAllCountries", { total: countries.length })}
        </button>
      )}
    </div>
  );
};

export default CountryNames;
