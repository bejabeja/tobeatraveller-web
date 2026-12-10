import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import SelectMenu from "../../components/form/SelectMenu";
import { getRecentAuditLog } from "../../services/auditLog";
import "./InternalAuditLog.scss";

const PAGE_SIZE = 50;
const SKELETON_ROWS = 8;

// One entry per action logged by the backend (api/src/utils/auditEvents.js).
// Adding a new audited event only means adding a line here, not touching the
// render logic below. The keys also drive the action filter dropdown.
const AUDIT_DESCRIPTIONS = {
  account_deleted_by_admin: (entry, t) => t("admin.auditAccountDeletedByAdmin", {
    actor: entry.actorUsername, target: entry.targetUsername,
  }),
  account_deleted_by_self: (entry, t) => t("admin.auditAccountDeletedBySelf", {
    target: entry.targetUsername,
  }),
  role_updated: (entry, t) => t("admin.auditRoleUpdated", {
    actor: entry.actorUsername, target: entry.targetUsername,
    previousRole: entry.metadata?.previousRole, newRole: entry.metadata?.newRole,
  }),
  tier_updated: (entry, t) => {
    const names = { actor: entry.actorUsername, target: entry.targetUsername ?? entry.targetUserId };
    if (entry.metadata?.newTier !== "premium") return t("admin.auditPremiumRemoved", names);
    return entry.metadata?.months
      ? t("admin.auditPremiumGiftedMonths", { ...names, count: entry.metadata.months })
      : t("admin.auditPremiumGiftedIndefinite", names);
  },
  login_success: (entry, t) => t("admin.auditLoginSuccess", { actor: entry.actorUsername }),
  login_failed: (entry, t) => t("admin.auditLoginFailed", {
    who: entry.actorUsername ?? entry.metadata?.email ?? "?",
  }),
  password_reset_requested: (entry, t) => t("admin.auditPasswordResetRequested", { actor: entry.actorUsername }),
  password_reset_completed: (entry, t) => t("admin.auditPasswordResetCompleted", {
    actor: entry.actorUsername ?? entry.actorId,
  }),
  email_verified: (entry, t) => t("admin.auditEmailVerified", { actor: entry.actorUsername ?? entry.actorId }),
  data_exported: (entry, t) => t("admin.auditDataExported", { actor: entry.actorUsername }),
  audit_log_purged: (entry, t) => t("admin.auditLogPurged", {
    actor: entry.actorUsername, deletedCount: entry.metadata?.deletedCount,
    months: entry.metadata?.months, trigger: entry.metadata?.trigger,
  }),
  referral_reward_granted: (entry, t) => t("admin.auditReferralRewardGranted", {
    target: entry.targetUsername ?? entry.targetUserId, rewardDays: entry.metadata?.rewardDays,
  }),
  referral_reward_capped: (entry, t) => t("admin.auditReferralRewardCapped", {
    target: entry.targetUsername ?? entry.targetUserId, monthlyLimit: entry.metadata?.monthlyLimit,
  }),
  subscription_started: (entry, t) => t(
    entry.metadata?.status === "trialing" ? "admin.auditSubscriptionTrialStarted" : "admin.auditSubscriptionStarted",
    { target: entry.targetUsername ?? entry.targetUserId },
  ),
  subscription_canceled: (entry, t) => t(
    entry.metadata?.previousStatus === "trialing" ? "admin.auditSubscriptionTrialExpired" : "admin.auditSubscriptionEnded",
    { target: entry.targetUsername ?? entry.targetUserId },
  ),
  subscription_cancellation_scheduled: (entry, t) => t(
    entry.metadata?.status === "trialing" ? "admin.auditTrialCanceled" : "admin.auditSubscriptionCancellationScheduled",
    { target: entry.targetUsername ?? entry.targetUserId },
  ),
  subscription_resumed: (entry, t) => t("admin.auditSubscriptionResumed", {
    target: entry.targetUsername ?? entry.targetUserId,
  }),
  subscription_terms_accepted: (entry, t) => t("admin.auditSubscriptionTermsAccepted", {
    target: entry.targetUsername ?? entry.targetUserId,
  }),
  subscription_refunded: (entry, t) => t("admin.auditSubscriptionRefunded", {
    target: entry.targetUsername ?? entry.targetUserId,
  }),
  subscription_disputed: (entry, t) => t("admin.auditSubscriptionDisputed", {
    target: entry.targetUsername ?? entry.targetUserId,
  }),
  subscription_trial_converted: (entry, t) => t("admin.auditTrialConverted", {
    target: entry.targetUsername ?? entry.targetUserId,
  }),
  subscription_payment_failed: (entry, t) => t("admin.auditSubscriptionPaymentFailed", {
    target: entry.targetUsername ?? entry.targetUserId,
  }),
  admin_notice_sent: (entry, t) => t("admin.auditNoticeSent", {
    actor: entry.actorUsername, target: entry.targetUsername, message: entry.metadata?.message,
  }),
  content_reported: (entry, t) => t("admin.auditContentReported", {
    actor: entry.actorUsername, type: t(`report.targetType.${entry.metadata?.targetType}`),
    target: entry.targetUsername ?? entry.targetUserId, reason: t(`report.reason.${entry.metadata?.reason}`),
  }),
  report_resolved: (entry, t) => t("admin.auditReportResolved", {
    actor: entry.actorUsername, target: entry.targetUsername ?? entry.targetUserId, decision: entry.metadata?.decision,
  }),
  content_removed_by_moderation: (entry, t) => t("admin.auditContentRemoved", {
    actor: entry.actorUsername, type: t(`report.targetType.${entry.metadata?.targetType}`),
    target: entry.targetUsername ?? entry.targetUserId,
  }),
  content_reinstated_by_moderation: (entry, t) => t("admin.auditContentReinstated", {
    actor: entry.actorUsername, type: t(`report.targetType.${entry.metadata?.targetType}`),
    target: entry.targetUsername ?? entry.targetUserId,
  }),
  reports_purged: (entry, t) => t("admin.auditReportsPurged", {
    months: entry.metadata?.months, deletedCount: entry.metadata?.deletedCount, trigger: entry.metadata?.trigger,
  }),
  feedback_status_changed: (entry, t) => t("admin.auditFeedbackStatusChanged", {
    actor: entry.actorUsername, target: entry.targetUsername ?? entry.targetUserId,
    status: t(`admin.feedbackStatus.${entry.metadata?.status}`),
  }),
  feedback_purged: (entry, t) => t("admin.auditFeedbackPurged", {
    months: entry.metadata?.months, deletedCount: entry.metadata?.deletedCount, trigger: entry.metadata?.trigger,
  }),
};

// "role_updated" -> "Role updated". Keeps the filter dropdown self-maintaining
// (see the comment above AUDIT_DESCRIPTIONS) instead of needing a parallel
// short-label translation per action on top of the full sentence it already has.
const humanizeAction = (key) => {
  const words = key.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const describeEntry = (entry, t) => {
  const describe = AUDIT_DESCRIPTIONS[entry.action];
  return describe ? describe(entry, t) : entry.action;
};

const InternalAuditLog = () => {
  const { t } = useTranslation();
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Discards a response if a newer request (e.g. the admin switched filters
  // again before this one resolved) has since been made.
  const latestRequestId = useRef(0);

  const loadEntries = (targetPage) => {
    const requestId = ++latestRequestId.current;
    setLoading(true);
    getRecentAuditLog({ limit: PAGE_SIZE, page: targetPage, action, dateFrom, dateTo })
      .then((res) => {
        if (requestId !== latestRequestId.current) return;
        setEntries((previous) => (targetPage === 1 ? res.entries : [...previous, ...res.entries]));
        setTotal(res.total);
        setPage(targetPage);
        setError(null);
      })
      .catch(() => { if (requestId === latestRequestId.current) setError("error"); })
      .finally(() => { if (requestId === latestRequestId.current) setLoading(false); });
  };

  useEffect(() => { loadEntries(1); }, [action, dateFrom, dateTo]);

  if (error) return <FeatureLoadState status={error} onRetry={() => loadEntries(1)} />;

  return (
    <section className="internal-audit-log">
      <div className="internal-audit-log__filters">
        <div className="internal-audit-log__filter">
          {t("admin.auditFilterActionLabel")}
          <SelectMenu
            variant="compact"
            ariaLabel={t("admin.auditFilterActionLabel")}
            options={[
              { value: "", label: t("admin.auditFilterAllActions") },
              ...Object.keys(AUDIT_DESCRIPTIONS).map((key) => ({ value: key, label: humanizeAction(key) })),
            ]}
            value={action}
            onChange={setAction}
          />
        </div>
        <label>
          {t("admin.auditFilterDateFromLabel")}
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </label>
        <label>
          {t("admin.auditFilterDateToLabel")}
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </label>
      </div>

      {loading && entries.length === 0 ? (
        <ul className="internal-audit-log__list" role="status" aria-busy="true" aria-label={t("common.loading")}>
          {Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <li key={i} className="internal-audit-log__row">
              <span className="skeleton skeleton--text internal-audit-log__description-skeleton" />
              <span className="skeleton skeleton--text internal-audit-log__date-skeleton" />
            </li>
          ))}
        </ul>
      ) : entries.length === 0 ? (
        <p className="internal-audit-log__empty">{t("admin.auditNoEntries")}</p>
      ) : (
        <>
          <ul className="internal-audit-log__list">
            {entries.map((entry) => (
              <li key={entry.id} className="internal-audit-log__row">
                <span className="internal-audit-log__description">{describeEntry(entry, t)}</span>
                <span className="internal-audit-log__date">{new Date(entry.createdAt).toLocaleString()}</span>
              </li>
            ))}
          </ul>
          <div className="internal-audit-log__footer">
            <span>{t("admin.auditShowingCount", { shown: entries.length, total })}</span>
            {entries.length < total && (
              <button type="button" disabled={loading} onClick={() => loadEntries(page + 1)}>
                {t("admin.auditLoadMore")}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
};

export default InternalAuditLog;
