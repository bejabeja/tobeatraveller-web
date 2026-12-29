import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import { IoLogoWhatsapp } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { getReferralBalance, selectAppConfigLoaded, selectBillingConfirmedOff } from "@tobeatraveller/shared";
import LoadError from "../../components/loadError/LoadError";
import PageHeader from "../../components/pageHeader/PageHeader";
import { getMyReferralInfo } from "../../services/referral";
import { generateAvatar } from "../../utils/constants/constants";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import "./Referral.scss";

const INVITE_STATUS_LABEL_KEYS = {
  rewarded: "referral.inviteStatusRewarded",
  capped: "referral.inviteStatusCapped",
  pending: "referral.inviteStatusPending",
  waiting: "referral.inviteStatusWaiting",
};

const Referral = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("referral.inviteTitle") });
  // The beta wording only once the API has said billing is off: after a failed answer, saying the
  // rewards wait for a launch that already happened would be false, the other wording is not.
  const betaWording = useSelector(selectBillingConfirmedOff);
  const appConfigLoaded = useSelector(selectAppConfigLoaded);
  const subtitleKey = betaWording ? "referral.betaSubtitle" : "referral.subtitle";
  const shareTextKey = betaWording ? "referral.betaShareText" : "referral.shareText";
  const [info, setInfo] = useState(null);
  const balance = getReferralBalance(info, { betaWording });
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  const loadInfo = () => {
    setLoading(true);
    setLoadFailed(false);
    getMyReferralInfo()
      .then(setInfo)
      .catch(() => setLoadFailed(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadInfo();
  }, []);

  const inviteLink = info?.referralCode
    ? `${window.location.origin}/register?ref=${encodeURIComponent(info.referralCode)}`
    : "";
  const shareMessage = `${t(shareTextKey)} ${inviteLink}`;
  // What is sent to friends waits for the setting, so it never goes out with the wrong wording.
  const canShare = !loading && appConfigLoaded && Boolean(inviteLink);

  const handleCopy = () => {
    navigator.clipboard
      .writeText(inviteLink)
      .then(() => toast.success(t("itinerary.linkCopied")))
      .catch(() => toast.error(t("itinerary.couldntCopyLink")));
  };

  const openShareMenu = () => navigator.share({ title: t("referral.shareTitle"), text: t(shareTextKey), url: inviteLink }).catch(() => {});

  return (
    <div className="referral inner-page section__container">
      <PageHeader title={t("referral.inviteTitle")} subtitle={t(subtitleKey)} backTo="/settings" />

      {loadFailed ? <LoadError message={t("referral.loadErrorToast")} onRetry={loadInfo} /> : (
        <>
          <section className="referral__box">
            <label className="referral__link-label" htmlFor="referral-link">{t("referral.linkLabel")}</label>
            <div className="referral__link-row">
              <input
                id="referral-link"
                className="referral__link-input"
                type="text"
                readOnly
                value={loading ? t("referral.loading") : inviteLink}
                onFocus={(event) => event.target.select()}
              />
              <button type="button" className="btn btn--secondary" onClick={handleCopy} disabled={!canShare}>{t("referral.copyButton")}</button>
            </div>
            {/* Whoever signs up without following the link, in the app or by typing the address, types the code in. */}
            {info?.referralCode && (
              <p className="referral__note">{t("referral.appCodeHint")} <strong>{info.referralCode}</strong></p>
            )}
          </section>

          <div className="referral__channels">
            <a
              className={`btn btn--primary${canShare ? "" : " btn--disabled"}`}
              href={canShare ? `https://wa.me/?text=${encodeURIComponent(shareMessage)}` : undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!canShare}
            >
              <IoLogoWhatsapp aria-hidden="true" /> {t("referral.shareByWhatsApp")}
            </a>
            {/* Where the device has no menu of its own to share with, email is the other way. */}
            {navigator.share ? (
              <button type="button" className="btn btn--secondary" onClick={openShareMenu} disabled={!canShare}>{t("referral.moreOptions")}</button>
            ) : (
              <a
                className={`btn btn--secondary${canShare ? "" : " btn--disabled"}`}
                href={canShare ? `mailto:?subject=${encodeURIComponent(t("referral.shareTitle"))}&body=${encodeURIComponent(shareMessage)}` : undefined}
                aria-disabled={!canShare}
              >
                {t("referral.shareEmail")}
              </a>
            )}
          </div>
        </>
      )}

      {/* Always, zero included: whoever comes back here wants to know how many months they have. */}
      {!loading && info && (
        <section className="referral__box" aria-labelledby="referral-progress">
          <h2 id="referral-progress" className="referral__section-title">{t("referral.progressTitle")}</h2>
          <div className="referral__stats">
            {/* Before the first invite only the months: a second zero would only discourage. */}
            {balance.visible && (
              <div className="referral__stat">
                <strong>{info.invited}</strong>
                <span>{t("referral.statsInvited")}</span>
              </div>
            )}
            <div className="referral__stat">
              <strong>{balance.months}</strong>
              <span>{t(balance.labelKey)}</span>
            </div>
          </div>
          {balance.noteKey && <p className="referral__note">{t(balance.noteKey)}</p>}
          {!balance.visible && <p className="referral__note">{t("referral.firstInviteHint")}</p>}
          {info.invites?.length > 0 && (
            <ul className="referral__invites" aria-label={t("referral.invitesTitle")}>
              {info.invites.map((invite) => (
                <li key={invite.id} className="referral__invite">
                  <img
                    className="referral__invite-avatar"
                    src={invite.referredUser.avatarUrl || generateAvatar(invite.referredUser.username)}
                    alt=""
                    onError={(event) => { event.currentTarget.src = generateAvatar(invite.referredUser.username); }}
                  />
                  <span className="referral__invite-text">
                    <strong>@{invite.referredUser.username}</strong>
                    <span className="referral__note">{t(INVITE_STATUS_LABEL_KEYS[invite.status] ?? INVITE_STATUS_LABEL_KEYS.pending)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {info.monthlyRewardLimit && <p className="referral__note">{t("referral.monthlyLimitNote", { limit: info.monthlyRewardLimit })}</p>}
        </section>
      )}
    </div>
  );
};

export default Referral;
