import { goToReturnPage, openAfterSignInState, passReturnTo, returnToState } from "./returnTo";

describe("returnToState", () => {
  it("brings them back to the same page, with its query, one page back", () => {
    expect(returnToState({ pathname: "/explore", search: "?location=Lisbon" })).toEqual({ redirectTo: "/explore?location=Lisbon", pagesBack: 1 });
  });

  it("works without a query", () => {
    expect(returnToState({ pathname: "/itinerary/abc" })).toEqual({ redirectTo: "/itinerary/abc", pagesBack: 1 });
  });

  it("says what needed an account", () => {
    expect(returnToState({ pathname: "/itinerary/abc" }, "like")).toEqual({ redirectTo: "/itinerary/abc", pagesBack: 1, reason: "like" });
  });
});

describe("openAfterSignInState", () => {
  it("opens another page once they have an account, as it is not behind to go back to", () => {
    expect(openAfterSignInState("/friend-profile/u2")).toEqual({ redirectTo: "/friend-profile/u2" });
  });
});

describe("passReturnTo", () => {
  it("keeps the way back one page long, as account pages take each other's place", () => {
    expect(passReturnTo({ redirectTo: "/itinerary/abc", pagesBack: 1, reason: "like" })).toEqual({ redirectTo: "/itinerary/abc", pagesBack: 1, reason: "like" });
  });

  it("keeps the page of a private page, which has nothing behind to count", () => {
    expect(passReturnTo({ redirectTo: "/passport" })).toEqual({ redirectTo: "/passport" });
  });

  it("passes nothing when there is no page to return to", () => {
    expect(passReturnTo(undefined)).toBeUndefined();
  });
});

describe("goToReturnPage", () => {
  it("goes back to the page behind instead of opening it again", () => {
    const navigate = jest.fn();

    goToReturnPage(navigate, { redirectTo: "/itinerary/abc", pagesBack: 2 });

    expect(navigate).toHaveBeenCalledWith(-2);
  });

  it("opens a private page in place of the login page", () => {
    const navigate = jest.fn();

    goToReturnPage(navigate, { redirectTo: "/passport" });

    expect(navigate).toHaveBeenCalledWith("/passport", { replace: true });
  });

  it("opens the home page when there is no page to return to", () => {
    const navigate = jest.fn();

    goToReturnPage(navigate, undefined);

    expect(navigate).toHaveBeenCalledWith("/", { replace: true });
  });
});
