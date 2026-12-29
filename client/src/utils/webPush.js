import { registerPushToken, toAppLanguage, unregisterPushToken } from "@tobeatraveller/shared";

const WEB_PLATFORM = "web";
export const PERMISSIONS = Object.freeze({ GRANTED: "granted", DENIED: "denied" });

export const browserSupportsPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const getRegistration = () => navigator.serviceWorker.getRegistration();

export const getPushSubscription = async () => {
  if (!browserSupportsPush()) return null;
  return (await getRegistration())?.pushManager.getSubscription() ?? null;
};

const register = (subscription, language) => {
  const { endpoint, keys } = subscription.toJSON();
  return registerPushToken({
    token: endpoint, platform: WEB_PLATFORM, locale: toAppLanguage(language), keys: { p256dh: keys.p256dh, auth: keys.auth },
  });
};

// Asks the person and, if they say yes, tells the API where to write to this browser. The
// question has to come first: Safari only shows it as the direct answer to a tap.
export const turnOnPush = async (publicKey, language) => {
  const permission = await Notification.requestPermission();
  if (permission !== PERMISSIONS.GRANTED) return permission;

  const registration = await getRegistration();
  if (!registration) throw new Error("The service worker is not ready");
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
  try {
    await register(subscription, language);
  } catch (error) {
    await subscription.unsubscribe();
    throw error;
  }
  return permission;
};

export const unregisterPush = async () => {
  const subscription = await getPushSubscription();
  if (subscription) await unregisterPushToken(subscription.endpoint);
};

export const unsubscribeFromPush = async () => {
  const subscription = await getPushSubscription();
  await subscription?.unsubscribe();
};

// Enough on this side: if the API cannot be told, it forgets the browser at the next push.
export const turnOffPush = async () => {
  await unregisterPush().catch(() => {});
  await unsubscribeFromPush();
};

// The API forgets the browsers it has not heard from in a while, and each one gets its pushes
// for whoever is signed in, in their language.
export const renewPush = async (language) => {
  const subscription = await getPushSubscription();
  if (subscription) await register(subscription, language);
};
