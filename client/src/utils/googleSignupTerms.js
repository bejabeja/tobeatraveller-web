const TERMS_SEEN_KEY = "google_signup_terms_seen";

// Whether they pressed "Continue with Google" with the terms in front of them. Kept in this tab
// while they are at Google: if a new account is needed on the way back, it is made without asking again.
export const rememberTermsSeen = (seen) => {
  try {
    if (seen) sessionStorage.setItem(TERMS_SEEN_KEY, "1");
    else sessionStorage.removeItem(TERMS_SEEN_KEY);
  } catch {
    // Without storage they are asked once more.
  }
};

export const takeTermsSeen = () => {
  try {
    const seen = sessionStorage.getItem(TERMS_SEEN_KEY) === "1";
    sessionStorage.removeItem(TERMS_SEEN_KEY);
    return seen;
  } catch {
    return false;
  }
};
