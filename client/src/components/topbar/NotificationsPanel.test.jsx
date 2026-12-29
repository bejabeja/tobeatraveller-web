import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mockDispatch = jest.fn();
let mockNotifications = [];
jest.mock("../notifications/NotificationItem", () => ({ __esModule: true, default: () => null, NotificationItemSkeleton: () => null }));

jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch, useSelector: (selector) => selector() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("@tobeatraveller/shared", () => ({
  initNotifications: jest.fn(() => "init-notifications"),
  readAllNotifications: jest.fn(() => "read-all"),
  selectNotifications: () => mockNotifications,
  selectNotificationsError: () => null,
  selectNotificationsLoading: () => false,
}));

import NotificationsPanel from "./NotificationsPanel";

const renderPanel = (isOpen) => render(<MemoryRouter><NotificationsPanel isOpen={isOpen} onClose={jest.fn()} /></MemoryRouter>);

describe("NotificationsPanel", () => {
  beforeEach(() => {
    mockDispatch.mockReset();
    mockNotifications = [];
  });

  it("loads the list when opened, and reads none by itself", () => {
    renderPanel(true);

    expect(mockDispatch).toHaveBeenCalledTimes(1);
    expect(mockDispatch).toHaveBeenCalledWith("init-notifications");
  });

  it("reads them all when asked", async () => {
    mockNotifications = [{ id: "n1", isRead: false }];
    mockDispatch.mockResolvedValue(true);
    renderPanel(true);

    fireEvent.click(screen.getByRole("button", { name: "notifications.markRead" }));

    expect(mockDispatch).toHaveBeenCalledWith("read-all");
  });

  it("does nothing while closed", () => {
    renderPanel(false);

    expect(mockDispatch).not.toHaveBeenCalled();
  });
});
