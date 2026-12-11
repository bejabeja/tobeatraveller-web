// One entry per action logged by the backend (api/src/utils/auditEvents.js).
// Adding a new audited event only means adding a line here, not touching the
// render logic in InternalAuditLog.jsx. The keys also drive the action filter dropdown.
export const AUDIT_DESCRIPTIONS = {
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
export const humanizeAction = (key) => {
  const words = key.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const describeEntry = (entry, t) => {
  const describe = AUDIT_DESCRIPTIONS[entry.action];
  return describe ? describe(entry, t) : entry.action;
};
