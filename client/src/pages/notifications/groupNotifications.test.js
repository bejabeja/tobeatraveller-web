import { groupNotifications } from "./groupNotifications";

const NOW = new Date("2026-12-28T12:00:00Z").getTime();

it("puts the unread ones first whatever their age, and the rest by when they came", () => {
  const groups = groupNotifications([
    { id: "old-unread", isRead: false, lastActivityAt: "2026-10-01T10:00:00Z" },
    { id: "recent", isRead: true, lastActivityAt: "2026-12-24T10:00:00Z" },
    { id: "old", isRead: true, lastActivityAt: "2026-11-01T10:00:00Z" },
  ], NOW);

  expect(groups.map(({ key, items }) => [key, items.map(({ id }) => id)])).toEqual([
    ["new", ["old-unread"]], ["thisWeek", ["recent"]], ["earlier", ["old"]],
  ]);
});

it("leaves out the groups with nothing in them", () => {
  const groups = groupNotifications([{ id: "old", isRead: true, lastActivityAt: "2026-11-01T10:00:00Z" }], NOW);

  expect(groups.map(({ key }) => key)).toEqual(["earlier"]);
});
