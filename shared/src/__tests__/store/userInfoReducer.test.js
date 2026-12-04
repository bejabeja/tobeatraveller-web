import { describe, expect, it } from "vitest";
import { userInfoReducer } from "../../store/user/userInfoReducer.js";
import { SET_ERROR_MY_INFO_ME, SET_MY_INFO_ME } from "../../store/user/userInfoActions.js";

const ME = { id: "u1", username: "jane" };

describe("userInfoReducer", () => {
  // Regression: a failed refresh of the signed-in user nulled their data, which
  // left every profile page on its skeleton and hid follow state across the app.
  it("keeps the signed-in user's data when a refresh fails", () => {
    const loaded = userInfoReducer(undefined, { type: SET_MY_INFO_ME, payload: ME });

    const failed = userInfoReducer(loaded, { type: SET_ERROR_MY_INFO_ME, payload: new Error("down") });

    expect(failed.me.data).toEqual(ME);
    expect(failed.me.loading).toBe(false);
    expect(failed.me.error).toBeInstanceOf(Error);
  });
});
