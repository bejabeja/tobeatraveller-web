// What the login and sign-up pages take in `state` to bring someone back to
// the page they were on once they have an account.
// `reason` says what needed an account, for the login page to tell them.
// `pagesBack` says how far back in the history that page is: one, as the links that open login
// or sign-up open them on top of it, and the account pages take each other's place (see
// passReturnTo). Going back there, instead of opening it again, leaves no second copy of it.
export const LOGIN_REASONS = { like: "like" };
export const returnToState = ({ pathname, search = "" }, reason) => ({
  redirectTo: `${pathname}${search}`,
  pagesBack: 1,
  ...(reason && { reason }),
});

// For a link that asks for an account to open another page than the one it is on (a person's
// profile from their card in a list): that page is not behind, so it opens once they have one.
export const openAfterSignInState = (pathname) => ({ redirectTo: pathname });

// The same way back, for a link from one account page to another (login, sign-up, a forgotten
// password). Those links replace the page they are on, so the way back stays one page long
// however many times someone switches between them.
export const passReturnTo = (state) => {
  if (!state?.redirectTo) return undefined;
  const { redirectTo, reason, pagesBack } = state;
  return { redirectTo, ...(reason && { reason }), ...(pagesBack && { pagesBack }) };
};

// Once they have an account. A private page that sent them to log in was replaced by the
// login page, and a link may ask for another page: with nothing behind to go back to, it opens
// in the login page's place.
export const goToReturnPage = (navigate, state) => {
  if (state?.pagesBack) navigate(-state.pagesBack);
  else navigate(state?.redirectTo || "/", { replace: true });
};

// A page of this web from an address someone could have written: "//other.site" would leave it.
export const ownPagePath = (value) =>
  typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/";
