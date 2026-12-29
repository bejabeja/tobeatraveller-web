import { redactPrivateParams } from "./analyticsEvents";
import { getCookieConsent, storeCookieConsent } from "./cookieConsent";
import { RECORDING_PRIVACY, withoutPageTitle } from "./recordingPrivacy";

const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY;
const POSTHOG_HOST = import.meta.env.VITE_POSTHOG_HOST;

export const REOPEN_COOKIE_PREFERENCES_EVENT = "reopen-cookie-preferences";

// posthog-js ships session recording/surveys bundled in by default (~600KB
// unminified), so it's dynamically imported instead of adding it to the
// critical-path bundle we just finished splitting down.
let posthogPromise = null;
const loadPosthog = () => {
  if (!POSTHOG_KEY) return null;
  posthogPromise ??= import("posthog-js").then((mod) => mod.default);
  return posthogPromise;
};

const allowsAnalytics = () => getCookieConsent()?.analytics === true;

let isStarted = false;
const startAnalytics = ({ recording }) => {
  loadPosthog()?.then((posthog) => {
    if (!isStarted) {
      isStarted = true;
      posthog.init(POSTHOG_KEY, {
        api_host: POSTHOG_HOST,
        person_profiles: "identified_only",
        capture_pageview: true,
        ...RECORDING_PRIVACY,
        disable_session_recording: !recording,
        before_send: [redactPrivateParams, withoutPageTitle],
      });
    }
    if (!recording) posthog.stopSessionRecording();
    // PostHog remembers a "no" said earlier on this device, over the "yes" that brings us here.
    if (posthog.has_opted_out_capturing()) posthog.opt_in_capturing();
    if (recording) posthog.startSessionRecording();
  });
};

// Only loads/initializes PostHog if the person already granted consent on a
// previous visit; never loads it just to check, so declining truly means
// nothing analytics-related is fetched.
export const initAnalyticsIfConsented = () => {
  if (allowsAnalytics()) startAnalytics(getCookieConsent());
};

export const saveCookieConsent = (consent) => {
  storeCookieConsent(consent);
  if (allowsAnalytics()) {
    startAnalytics(getCookieConsent());
    return;
  }
  // Loaded earlier in this visit: stopped too, instead of only noting the answer.
  posthogPromise?.then((posthog) => {
    posthog.stopSessionRecording();
    posthog.opt_out_capturing();
  });
};

// Only the id and username: PostHog needs nothing else to tell people apart.
export const identifyUser = (user) => {
  if (!user?.id || !allowsAnalytics()) return;
  loadPosthog()?.then((posthog) => posthog.identify(user.id, { username: user.username }));
};

export const resetAnalytics = () => {
  if (!allowsAnalytics()) return;
  loadPosthog()?.then((posthog) => posthog.reset());
};

// Only with consent, like everything else here. Event names and properties
// live in analyticsEvents.js; never put personal data in the properties.
export const trackEvent = (event, properties = {}) => {
  if (!allowsAnalytics()) return;
  loadPosthog()?.then((posthog) => posthog.capture(event, properties));
};
