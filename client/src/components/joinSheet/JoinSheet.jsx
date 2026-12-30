import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { googleSignInUrl } from "../../services/auth";
import { returnToState } from "../../utils/returnTo";
import { GoogleLogo } from "../auth/GoogleSignInButton";
import Sheet from "../sheet/Sheet";
import "./JoinSheet.scss";

// Saving without an account: the ways to get one, over what they were doing (`children` shows it).
const JoinSheet = ({ title, text, note, onClose, children }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const returnState = returnToState(location);

  return (
    <Sheet title={title} onClose={onClose}>
      {children}
      <p className="join-sheet__text">{text}</p>
      <a className="join-sheet__google" href={googleSignInUrl({ returnTo: returnState.redirectTo })}>
        <GoogleLogo />
        {t("auth.continueWithGoogle")}
      </a>
      <Link to="/register" state={returnState} className="btn btn--secondary join-sheet__email">
        {t("auth.continueWithEmail")}
      </Link>
      <p className="join-sheet__note">{note}</p>
      <p className="join-sheet__login">
        {t("auth.alreadyHaveAccount")} <Link to="/login" state={returnState}>{t("auth.signIn")}</Link>
      </p>
    </Sheet>
  );
};

export default JoinSheet;
