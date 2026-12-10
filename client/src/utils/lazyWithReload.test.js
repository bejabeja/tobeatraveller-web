import { loadOrReload } from "./lazyWithReload";

const chunkError = () => new TypeError("Failed to fetch dynamically imported module: https://example.test/assets/Home-abc.js");

let reload;

beforeEach(() => {
  sessionStorage.clear();
  reload = jest.fn();
  Object.defineProperty(window, "location", { configurable: true, value: { reload } });
});

describe("loadOrReload", () => {
  it("returns the page when it loads", async () => {
    await expect(loadOrReload(() => Promise.resolve({ default: "page" }))).resolves.toEqual({ default: "page" });
    expect(reload).not.toHaveBeenCalled();
  });

  // Regression: after a deploy, an open tab asked for a page file that was gone and showed "Something went wrong".
  it("reloads the tab once when the page file no longer exists, and keeps waiting for it", async () => {
    const outcome = await Promise.race([
      loadOrReload(() => Promise.reject(chunkError())).then(() => "settled"),
      new Promise((resolve) => setTimeout(() => resolve("still waiting"), 20)),
    ]);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(outcome).toBe("still waiting");
  });

  it("does not reload in a loop: the second failure right after surfaces the error", async () => {
    sessionStorage.setItem("chunk-reload-at", String(Date.now()));
    const error = chunkError();

    await expect(loadOrReload(() => Promise.reject(error))).rejects.toBe(error);
    expect(reload).not.toHaveBeenCalled();
  });

  it("surfaces any other error as it is", async () => {
    const error = new Error("boom");

    await expect(loadOrReload(() => Promise.reject(error))).rejects.toBe(error);
    expect(reload).not.toHaveBeenCalled();
  });

  it("surfaces the error when the browser will not keep the mark, instead of risking a loop", async () => {
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
    const error = chunkError();

    await expect(loadOrReload(() => Promise.reject(error))).rejects.toBe(error);
    expect(reload).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});
