import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { GoogleLogo } from "../../components/auth/GoogleSignInButton";
import Sheet from "../../components/sheet/Sheet";
import { googleSignInUrl } from "../../services/auth";
import { returnToState } from "../../utils/returnTo";
import TripPreview from "./TripPreview";
import "./JoinSheet.scss";

// Saving without an account: the ways to get one, over the trip they were reading.
const JoinSheet = ({ itinerary, onClose }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const returnState = returnToState(location);

  return (
    <Sheet title={t("itinerary.joinToSave")} onClose={onClose}>
      <TripPreview itinerary={itinerary} caption={t("itinerary.joinSaving")} />
      <p className="join-sheet__text">{t("itinerary.joinText")}</p>
      <a className="join-sheet__google" href={googleSignInUrl({ returnTo: returnState.redirectTo })}>
        <GoogleLogo />
        {t("auth.continueWithGoogle")}
      </a>
      <Link to="/register" state={returnState} className="btn btn--secondary join-sheet__email">
        {t("auth.continueWithEmail")}
      </Link>
      <p className="join-sheet__login">
        {t("auth.alreadyHaveAccount")} <Link to="/login" state={returnState}>{t("auth.signIn")}</Link>
      </p>
    </Sheet>
  );
};

export default JoinSheet;
