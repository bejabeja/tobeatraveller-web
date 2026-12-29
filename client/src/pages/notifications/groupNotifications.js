const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Unread ones first whatever their age, then the rest by when they came. Empty groups are left out.
export const groupNotifications = (notifications, now = Date.now()) => {
  const groupOf = ({ isRead, lastActivityAt }) => {
    if (!isRead) return "new";
    return now - new Date(lastActivityAt).getTime() < WEEK_MS ? "thisWeek" : "earlier";
  };
  return ["new", "thisWeek", "earlier"]
    .map((key) => ({ key, items: notifications.filter((notification) => groupOf(notification) === key) }))
    .filter(({ items }) => items.length > 0);
};
