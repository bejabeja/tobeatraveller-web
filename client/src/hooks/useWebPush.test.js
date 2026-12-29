import { act, renderHook, waitFor } from "@testing-library/react";

jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ i18n: { resolvedLanguage: "es" } }) }));
jest.mock("@tobeatraveller/shared", () => ({ selectWebPushPublicKey: () => "key", updateNotificationPreferences: jest.fn() }));

let mockIsSubscribed;
jest.mock("../utils/webPush", () => ({
  PERMISSIONS: { GRANTED: "granted", DENIED: "denied" },
  browserSupportsPush: () => true,
  getPushSubscription: async () => (mockIsSubscribed ? {} : null),
  turnOnPush: async () => { mockIsSubscribed = true; return "granted"; },
  turnOffPush: async () => { mockIsSubscribed = false; },
}));

import { updateNotificationPreferences } from "@tobeatraveller/shared";
import { PUSH_STATUSES, useWebPush } from "./useWebPush";

beforeEach(() => {
  jest.clearAllMocks();
  mockIsSubscribed = false;
  window.Notification = { permission: "granted" };
});
afterEach(() => { delete window.Notification; });

const renderWebPush = async () => {
  const { result } = renderHook(() => useWebPush());
  await waitFor(() => expect(result.current.status).toBe(PUSH_STATUSES.OFF));
  return result;
};

it("turns the pushes on, in this browser and in the account", async () => {
  updateNotificationPreferences.mockResolvedValue();
  const result = await renderWebPush();

  await act(() => result.current.turnOn());

  expect(updateNotificationPreferences).toHaveBeenCalledWith({ pushEnabled: true });
  expect(result.current.status).toBe(PUSH_STATUSES.ON);
});

// Regression: it said they were off while the browser was already subscribed.
it("leaves this browser without pushes when the account cannot be told", async () => {
  updateNotificationPreferences.mockRejectedValue(new Error("down"));
  const result = await renderWebPush();

  await act(() => expect(result.current.turnOn()).rejects.toThrow("down"));

  expect(mockIsSubscribed).toBe(false);
  expect(result.current.status).toBe(PUSH_STATUSES.OFF);
});
