import { act, render, screen } from "@testing-library/react";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("../../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "user-1" }) }));

import { cacheSet, offlineEditingCacheKey } from "../../utils/offlineCache";
import OfflineNotice from "./OfflineNotice";

const setBrowserOnline = (online) => {
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
  window.dispatchEvent(new Event(online ? "online" : "offline"));
};

beforeEach(() => localStorage.clear());
afterEach(() => act(() => setBrowserOnline(true)));

it("says nothing with a connection, and appears as soon as it is lost", () => {
  render(<OfflineNotice showsKeptCopy={false} />);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();

  act(() => setBrowserOnline(false));

  expect(screen.getByRole("status")).toBeInTheDocument();
});

it("promises to save what is noted only to whoever may write without a connection", () => {
  const { unmount } = render(<OfflineNotice showsKeptCopy />);
  expect(screen.getByRole("status")).toHaveTextContent("common.showingCachedData");
  unmount();

  cacheSet(offlineEditingCacheKey("user-1"), true);
  render(<OfflineNotice showsKeptCopy />);

  expect(screen.getByRole("status")).toHaveTextContent("offline.keepWriting");
});
