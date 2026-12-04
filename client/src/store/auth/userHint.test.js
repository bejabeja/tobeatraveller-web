import { getUserHint, saveUserHint } from "./userHint";

const USER = { id: "u1", username: "jane", avatarUrl: null, role: "user" };

describe("saveUserHint", () => {
  afterEach(() => jest.restoreAllMocks());

  // Regression: with storage blocked (Safari private mode, quota full) a successful
  // login or logout was reported as failed because setItem threw.
  it("does not throw when storage refuses the write", () => {
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });

    expect(() => saveUserHint(USER)).not.toThrow();
  });

  it("does not throw when storage refuses the removal", () => {
    jest.spyOn(Storage.prototype, "removeItem").mockImplementation(() => { throw new Error("blocked"); });

    expect(() => saveUserHint(null)).not.toThrow();
  });

  it("stores only the public fields and reads them back", () => {
    saveUserHint({ ...USER, email: "secret@example.com" });

    expect(getUserHint()).toEqual(USER);
  });
});
