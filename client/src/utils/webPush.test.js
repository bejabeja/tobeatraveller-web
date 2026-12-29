jest.mock("@tobeatraveller/shared", () => ({
  registerPushToken: jest.fn(), unregisterPushToken: jest.fn(), toAppLanguage: (language) => language,
}));

import { registerPushToken, unregisterPushToken } from "@tobeatraveller/shared";
import { renewPush, turnOffPush, turnOnPush } from "./webPush";

const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc";
const KEYS = { p256dh: "key", auth: "secret" };
let subscription;
let pushManager;

beforeEach(() => {
  jest.resetAllMocks();
  registerPushToken.mockResolvedValue();
  unregisterPushToken.mockResolvedValue();
  subscription = { endpoint: ENDPOINT, toJSON: () => ({ endpoint: ENDPOINT, keys: KEYS }), unsubscribe: jest.fn().mockResolvedValue(true) };
  pushManager = { subscribe: jest.fn().mockResolvedValue(subscription), getSubscription: jest.fn().mockResolvedValue(subscription) };
  window.PushManager = function PushManager() {};
  window.Notification = { permission: "default", requestPermission: jest.fn().mockResolvedValue("granted") };
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true, value: { getRegistration: jest.fn().mockResolvedValue({ pushManager }) },
  });
});

afterEach(() => {
  delete window.PushManager;
  delete window.Notification;
  delete navigator.serviceWorker;
});

it("tells the API where to write to this browser once the person says yes", async () => {
  expect(await turnOnPush("public", "es")).toBe("granted");

  expect(pushManager.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: "public" });
  expect(registerPushToken).toHaveBeenCalledWith({ token: ENDPOINT, platform: "web", locale: "es", keys: KEYS });
});

it("keeps nothing when the person says no", async () => {
  window.Notification.requestPermission.mockResolvedValue("denied");

  expect(await turnOnPush("public", "es")).toBe("denied");

  expect(pushManager.subscribe).not.toHaveBeenCalled();
  expect(registerPushToken).not.toHaveBeenCalled();
});

it("does not stay half on when the API cannot be told", async () => {
  registerPushToken.mockRejectedValue(new Error("down"));

  await expect(turnOnPush("public", "es")).rejects.toThrow("down");

  expect(subscription.unsubscribe).toHaveBeenCalled();
});

it("turns off on this browser even when the API cannot be told", async () => {
  unregisterPushToken.mockRejectedValue(new Error("down"));

  await turnOffPush();

  expect(subscription.unsubscribe).toHaveBeenCalled();
});

it("only renews a browser where they were turned on", async () => {
  await renewPush("fr");
  pushManager.getSubscription.mockResolvedValue(null);
  await renewPush("fr");

  expect(registerPushToken).toHaveBeenCalledTimes(1);
});

it("does nothing in a browser without pushes", async () => {
  delete window.PushManager;

  await turnOffPush();
  await renewPush("es");

  expect(registerPushToken).not.toHaveBeenCalled();
  expect(unregisterPushToken).not.toHaveBeenCalled();
});
