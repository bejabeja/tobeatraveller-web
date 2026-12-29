import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import toast from "react-hot-toast";

let mockNotifications;
let mockMarked = true;
const mockDispatch = jest.fn(async (action) => (action === "read-all" ? mockMarked : null));

jest.mock("react-hot-toast", () => ({ __esModule: true, default: { error: jest.fn() } }));
jest.mock("react-redux", () => ({
  useDispatch: () => mockDispatch,
  useSelector: (selector) => selector(),
}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("@tobeatraveller/shared", () => ({
  loadMoreNotifications: jest.fn(),
  initNotifications: () => "init",
  readAllNotifications: () => "read-all",
  selectNotifications: () => mockNotifications,
  selectNotificationsError: () => null,
  selectNotificationsLoading: () => false,
  selectNotificationsLoadingMore: () => false,
  selectNotificationsPage: () => 1,
  selectNotificationsTotalPages: () => 1,
}));
jest.mock("../../components/notifications/NotificationItem", () => ({
  __esModule: true,
  default: ({ notification }) => <p>notification:{notification.id}</p>,
}));

import Notifications from "./Notifications";

const LONG_AGO = "2020-01-01T10:00:00Z";
const renderPage = () => render(<MemoryRouter><Notifications /></MemoryRouter>);

beforeEach(() => {
  jest.clearAllMocks();
  mockMarked = true;
  mockNotifications = [{ id: "n1", isRead: false, lastActivityAt: LONG_AGO }, { id: "n2", isRead: true, lastActivityAt: LONG_AGO }];
});

describe("Notifications", () => {
  it("shows the new ones apart from the earlier ones", () => {
    renderPage();

    const fresh = screen.getByRole("region", { name: "notifications.new" });
    const earlier = screen.getByRole("region", { name: "notifications.earlier" });
    expect(within(fresh).getByText("notification:n1")).toBeInTheDocument();
    expect(within(earlier).getByText("notification:n2")).toBeInTheDocument();
  });

  it("only marks them as read when asked to, not by opening the page", () => {
    renderPage();
    expect(mockDispatch).not.toHaveBeenCalledWith("read-all");

    fireEvent.click(screen.getByRole("button", { name: "notifications.markRead" }));

    expect(mockDispatch).toHaveBeenCalledWith("read-all");
  });

  it("says so when they could not be marked", async () => {
    mockMarked = false;
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "notifications.markRead" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("notifications.markReadError"));
  });

  it("does not offer to mark anything when all are read", () => {
    mockNotifications = [{ id: "n2", isRead: true, lastActivityAt: LONG_AGO }];

    renderPage();

    expect(screen.queryByRole("button", { name: "notifications.markRead" })).not.toBeInTheDocument();
  });

  // Regression: with nothing yet, the page only waited, with nowhere to go.
  it("offers a way to other vanlifers when there is nothing yet", () => {
    mockNotifications = [];

    renderPage();

    expect(screen.getByRole("link", { name: "home.seePeople" })).toHaveAttribute("href", "/explore/people");
  });
});
