jest.mock("../../i18n", () => ({ __esModule: true, default: { t: (key) => key } }));
jest.mock("../../services/auth", () => ({ createNewUser: jest.fn(), login: jest.fn(), logout: jest.fn(), completeGoogleSignup: jest.fn() }));
jest.mock("react-hot-toast", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("../../services/users", () => ({ getUserForAuth: jest.fn() }));
jest.mock("../../utils/analytics", () => ({ resetAnalytics: jest.fn() }));
jest.mock("../user/userInfoActions", () => ({ resetUserInfo: () => ({ type: "@userInfo/reset" }) }));

import { getUserForAuth } from "../../services/users";
import { toast } from "react-hot-toast";
import { completeGoogleSignup, createNewUser, login } from "../../services/auth";
import { createUser, createUserWithGoogle, finishGoogleSignIn, initAuthUser } from "./authActions";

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

    await createUserWithGoogle({ language: "es" }, onSuccess)((action) => dispatched.push(action));

    expect(completeGoogleSignup).toHaveBeenCalledWith({ language: "es" });
    expect(dispatched).toEqual([{ type: "@auth/login", payload: HINT }]);
    expect(onSuccess).toHaveBeenCalled();
  });

  it("says why the account could not be made, as there is no field to say it next to", async () => {
    completeGoogleSignup.mockRejectedValue(Object.assign(new Error("Email already in use"), { status: 409, field: "email" }));
    const dispatched = [];

    await createUserWithGoogle({ language: "es" }, jest.fn())((action) => dispatched.push(action));

    expect(dispatched).toEqual([]);
    expect(toast.error).toHaveBeenCalled();
  });
});

describe("createUser", () => {
  const ACCOUNT = { email: "jane@example.com", password: "secret123" };

  it("signs in the account just made", async () => {
    createNewUser.mockResolvedValue({});
    login.mockResolvedValue(HINT);
    const dispatched = [];
    const onSuccess = jest.fn();

    await createUser(ACCOUNT, onSuccess)((action) => dispatched.push(action));

    expect(dispatched).toEqual([{ type: "@auth/login", payload: HINT }]);
    expect(onSuccess).toHaveBeenCalled();
  });

  it("leaves an email in use for its field, without saying it twice", async () => {
    createNewUser.mockRejectedValue(Object.assign(new Error("taken"), { status: 409, field: "email" }));
    const dispatched = [];

    await createUser(ACCOUNT, jest.fn())((action) => dispatched.push(action));

    expect(dispatched).toEqual([{ type: "@auth/create-user", error: { message: "taken", status: 409, field: "email" } }]);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("says what no field can", async () => {
    createNewUser.mockRejectedValue(Object.assign(new Error("down"), { status: 500 }));

    await createUser(ACCOUNT, jest.fn())(() => {});

    expect(toast.error).toHaveBeenCalled();
  });
});
