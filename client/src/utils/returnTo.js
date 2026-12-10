// What the login and sign-up pages take in `state` to bring someone back to
// the page they were on once they have an account.
// `reason` says what needed an account, for the login page to tell them.
export const LOGIN_REASONS = { like: "like" };
export const returnToState = ({ pathname, search = "" }, reason) => ({
  redirectTo: `${pathname}${search}`,
  ...(reason && { reason }),
});
