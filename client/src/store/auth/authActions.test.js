jest.mock("../../i18n", () => ({ __esModule: true, default: { t: (key) => key } }));
jest.mock("../../services/auth", () => ({ createNewUser: jest.fn(), login: jest.fn(), logout: jest.fn(), completeGoogleSignup: jest.fn() }));
jest.mock("react-hot-toast", () => ({ toast: { success: jest.fn(), error: jest.fn(), promise: (promise) => promise } }));
jest.mock("../../services/users", () => ({ getUserForAuth: jest.fn() }));
jest.mock("../../utils/analytics", () => ({ resetAnalytics: jest.fn() }));
jest.mock("../user/userInfoActions", () => ({ resetUserInfo: () => ({ type: "@userInfo/reset" }) }));

import { getUserForAuth } from "../../services/users";
import { completeGoogleSignup } from "../../services/auth";
import { createUserWithGoogle, finishGoogleSignIn, initAuthUser } from "./authActions";

const HINT = { id: "u1", username: "jane", avatarUrl: null, role: "user" };
const run = async () => {
  const dispatched = [];
  await initAuthUser()((action) => dispatched.push(action));
  return dispatched;
};

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});

describe("initAuthUser", () => {
  // Regression: a failed session check (the API down for a moment, a bad
  // connection) signed the user out and sent every private page to /login.
  it("keeps whoever was signed in when the session can't be checked", async () => {
    localStorage.setItem("user_hint", JSON.stringify(HINT));
    getUserForAuth.mockRejectedValue(Object.assign(new Error("down"), { status: 503 }));

    const dispatched = await run();

    expect(dispatched).toEqual([{ type: "@auth/init", payload: HINT }]);
    expect(JSON.parse(localStorage.getItem("user_hint"))).toEqual(HINT);
  });

  it("signs out, and forgets who it was, when there is no session", async () => {
    localStorage.setItem("user_hint", JSON.stringify(HINT));
    getUserForAuth.mockResolvedValue(null);

    const dispatched = await run();

    expect(dispatched[0]).toEqual({ type: "@auth/init", payload: null });
    expect(localStorage.getItem("user_hint")).toBeNull();
  });

  it("does not ask the API when nobody has signed in on this browser", async () => {
    const dispatched = await run();

    expect(getUserForAuth).not.toHaveBeenCalled();
    expect(dispatched[0]).toEqual({ type: "@auth/init", payload: null });
  });
});

describe("finishGoogleSignIn", () => {
  it("signs in the account the Google session belongs to, and remembers it on this browser", async () => {
    getUserForAuth.mockResolvedValue(HINT);
    const dispatched = [];
    const onSuccess = jest.fn();

    await finishGoogleSignIn(onSuccess, jest.fn())((action) => dispatched.push(action));

    expect(dispatched).toEqual([{ type: "@auth/login", payload: HINT }]);
    expect(JSON.parse(localStorage.getItem("user_hint"))).toEqual(HINT);
    expect(onSuccess).toHaveBeenCalled();
  });

  it("signs nobody in when there turned out to be no session", async () => {
    getUserForAuth.mockResolvedValue(null);
    const dispatched = [];
    const onFailure = jest.fn();

    await finishGoogleSignIn(jest.fn(), onFailure)((action) => dispatched.push(action));

    expect(dispatched).toEqual([]);
    expect(localStorage.getItem("user_hint")).toBeNull();
    expect(onFailure).toHaveBeenCalled();
  });
});

describe("createUserWithGoogle", () => {
  it("signs in the account just made and remembers it on this browser", async () => {
    completeGoogleSignup.mockResolvedValue(HINT);
    const dispatched = [];
    const onSuccess = jest.fn();

    await createUserWithGoogle({ username: "jane" }, onSuccess)((action) => dispatched.push(action));

    expect(completeGoogleSignup).toHaveBeenCalledWith({ username: "jane" });
    expect(dispatched).toEqual([{ type: "@auth/login", payload: HINT }]);
    expect(onSuccess).toHaveBeenCalled();
  });

  it("keeps the API's answer for the form when the username is taken", async () => {
    completeGoogleSignup.mockRejectedValue(Object.assign(new Error("taken"), { status: 409, field: "username" }));
    const dispatched = [];

    await createUserWithGoogle({ username: "jane" }, jest.fn())((action) => dispatched.push(action));

    expect(dispatched).toEqual([{ type: "@auth/create-user", error: { message: "taken", status: 409, field: "username" } }]);
  });
});
