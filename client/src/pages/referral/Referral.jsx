import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import {
  IoCopyOutline, IoGiftOutline, IoLinkOutline, IoLogoWhatsapp, IoMailOutline,
  IoMapOutline, IoPersonAddOutline, IoShareSocialOutline,
} from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { getReferralBalance, selectAppConfigLoaded, selectBillingConfirmedOff } from "@tobeatraveller/shared";
import { getMyReferralInfo } from "../../services/referral";
import { generateAvatar } from "../../utils/constants/constants";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import "./Referral.scss";

const STEPS = [
  { key: "howItWorksStep1", Icon: IoLinkOutline },
  { key: "howItWorksStep2", Icon: IoPersonAddOutline },
  { key: "howItWorksStep3", Icon: IoMapOutline },
];

const INVITE_STATUS_LABEL_KEYS = {
  rewarded: "referral.inviteStatusRewarded",
  capped: "referral.inviteStatusCapped",
  pending: "referral.inviteStatusPending",
  waiting: "referral.inviteStatusWaiting",
};

const Referral = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("referral.title") });
  // The beta wording only once the API has said billing is off: after a failed answer, saying the
  // rewards wait for a launch that already happened would be false, the other wording is not.
  const betaWording = useSelector(selectBillingConfirmedOff);
  const appConfigLoaded = useSelector(selectAppConfigLoaded);
  const subtitleKey = betaWording ? "referral.betaSubtitle" : "referral.subtitle";
  const shareTextKey = betaWording ? "referral.betaShareText" : "referral.shareText";
  const steps = betaWording ? STEPS.map((step) => (step.key === "howItWorksStep3" ? { ...step, key: "betaHowItWorksStep3" } : step)) : STEPS;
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
    ? `${window.location.origin}/register?ref=${info.referralCode}`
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

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({ title: t("referral.shareTitle"), text: t(shareTextKey), url: inviteLink }).catch(() => {});
    } else {
      handleCopy();
    }
  };

  return (
    <div className="referral section__container">
      {/* Side by side on a wide screen: the reward and the way to claim it,
          both in view without scrolling. */}
      <div className="referral__top">
        {/* The reward leads: a month for each of you is what makes it worth sharing. */}
        <header className="referral__hero">
          <IoGiftOutline className="referral__hero-icon" aria-hidden="true" />
          <h1 className="referral__title">{t("referral.title")}</h1>
          <p className="referral__subtitle">{t(subtitleKey)}</p>
          <ul className="referral__rewards">
            {[t("referral.rewardForYou"), t("referral.rewardForFriend")].map((forWhom) => (
              <li key={forWhom} className="referral__reward">
                <strong>{t("referral.rewardAmount")}</strong>
                <span>{forWhom}</span>
              </li>
            ))}
          </ul>
        </header>

        <section className="referral__card referral__share" aria-label={t("referral.shareButton")}>
          <button type="button" className="btn btn--primary referral__share-btn" onClick={handleShare} disabled={!canShare}>
            <IoShareSocialOutline aria-hidden="true" /> {t("referral.shareButton")}
          </button>
          <div className="referral__channels">
            <a
              className={`btn btn--secondary referral__channel${canShare ? "" : " btn--disabled"}`}
              href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!canShare}
            >
              <IoLogoWhatsapp aria-hidden="true" /> {t("referral.shareWhatsApp")}
            </a>
            <a
              className={`btn btn--secondary referral__channel${canShare ? "" : " btn--disabled"}`}
              href={`mailto:?subject=${encodeURIComponent(t("referral.shareTitle"))}&body=${encodeURIComponent(shareMessage)}`}
              aria-disabled={!canShare}
            >
              <IoMailOutline aria-hidden="true" /> {t("referral.shareEmail")}
            </a>
          </div>

          {loadFailed && (
            <p className="error-message" role="alert">
              {t("referral.loadErrorToast")}{" "}
              <button type="button" className="referral__retry" onClick={loadInfo}>{t("common.retry")}</button>
            </p>
          )}
          <label className="referral__link-label" htmlFor="referral-link">{t("referral.linkLabel")}</label>
          <div className="referral__link-row">
            <input
              id="referral-link"
              className="referral__link-input"
              type="text"
              readOnly
              value={loading ? t("referral.loading") : inviteLink}
              onFocus={(e) => e.target.select()}
            />
            <button type="button" className="referral__copy-btn" onClick={handleCopy} disabled={!canShare}>
              <IoCopyOutline aria-hidden="true" /> {t("referral.copyButton")}
            </button>
          </div>
          {/* Whoever signs up without following the link, in the app or by typing the address, types the code in. */}
          {info?.referralCode && (
            <p className="referral__code-hint">
              {t("referral.appCodeHint")} <strong>{info.referralCode}</strong>
            </p>
          )}
        </section>
      </div>

      {/* Always, zero included: whoever comes back here wants to know how many months they have. */}
      {!loading && info && (
        <section className="referral__card referral__progress" aria-labelledby="referral-progress">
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
          {balance.noteKey && <p className="referral__limit-note">{t(balance.noteKey)}</p>}
          {!balance.visible && <p className="referral__first-hint">{t("referral.firstInviteHint")}</p>}
          {info.invites?.length > 0 && (
            <ul className="referral__invites" aria-label={t("referral.invitesTitle")}>
              {info.invites.map((invite) => (
                <li key={invite.id} className="referral__invite">
                  <img
                    className="referral__invite-avatar"
                    src={invite.referredUser.avatarUrl || generateAvatar(invite.referredUser.username)}
                    alt=""
                    onError={(e) => { e.currentTarget.src = generateAvatar(invite.referredUser.username); }}
                  />
                  <span className="referral__invite-username">@{invite.referredUser.username}</span>
                  <span className={`referral__invite-status referral__invite-status--${invite.status}`}>
                    {t(INVITE_STATUS_LABEL_KEYS[invite.status] ?? INVITE_STATUS_LABEL_KEYS.pending)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          </section>
      )}

      <section className="referral__how" aria-labelledby="referral-how">
        <h2 id="referral-how" className="referral__section-title">{t("referral.howItWorksTitle")}</h2>
        <ol className="referral__steps">
          {steps.map((step, index) => {
            const { Icon } = step;
            return (
              <li key={step.key} className="referral__step">
                <span className="referral__step-icon" aria-hidden="true"><Icon /></span>
                <span className="referral__step-number">{index + 1}</span>
                <span className="referral__step-text">{t(`referral.${step.key}`)}</span>
              </li>
            );
          })}
        </ol>
        {info?.monthlyRewardLimit && (
          <p className="referral__limit-note">{t("referral.monthlyLimitNote", { limit: info.monthlyRewardLimit })}</p>
        )}
        {betaWording && <p className="referral__limit-note">{t("referral.betaNote")}</p>}
      </section>
    </div>
  );
};

export default Referral;
