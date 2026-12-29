// Its own name for what is agreed to now, recording the screen included: whoever said yes
// before that existed is asked again.
const CONSENT_KEY = "analytics_and_recording_consent";
const ANSWERS = Object.freeze({ EVERYTHING: "granted", ANALYTICS_ONLY: "analytics", NOTHING: "denied" });

// What they agreed to on this device, or null while they have not answered.
export const getCookieConsent = () => {
  const answer = localStorage.getItem(CONSENT_KEY);
  if (!answer) return null;
  return {
    analytics: answer === ANSWERS.EVERYTHING || answer === ANSWERS.ANALYTICS_ONLY,
    recording: answer === ANSWERS.EVERYTHING,
  };
};

// The recording is part of the analytics: without them there is nothing to record with.
const answerFor = ({ analytics, recording }) => {
  if (!analytics) return ANSWERS.NOTHING;
  return recording ? ANSWERS.EVERYTHING : ANSWERS.ANALYTICS_ONLY;
};

export const storeCookieConsent = (consent) => localStorage.setItem(CONSENT_KEY, answerFor(consent));
