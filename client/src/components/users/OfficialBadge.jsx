import { useTranslation } from "react-i18next";
import { MdVerified } from "react-icons/md";
import "./OfficialBadge.scss";

const OfficialBadge = ({ size = 16 }) => {
  const { t } = useTranslation();
  return <MdVerified className="official-badge" size={size} title={t("profile.officialAccount")} />;
};

export default OfficialBadge;
