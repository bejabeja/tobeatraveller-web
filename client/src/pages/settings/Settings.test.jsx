import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { MemoryRouter } from "react-router-dom";

let mockMe = { id: "user-1", username: "jane", email: "jane@example.com" };
let mockIsPhone = true;
const mockDispatch = jest.fn();
const mockLogout = jest.fn();

jest.mock("react-redux", () => ({
  useSelector: (selector) => selector(),
  useDispatch: () => mockDispatch,
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key) => (key === "editProfile.deleteWord" ? "EDITPROFILE.DELETEWORD" : key) }),
}));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock("../../i18n", () => ({ __esModule: true, default: { resolvedLanguage: "en", changeLanguage: jest.fn() } }));
// A plain select with the same options, so the tests can pick one.
jest.mock("../../components/form/SelectMenu", () => {
  const React = require("react");
  return ({ options, value, onChange, ariaLabel, placeholder }) => React.createElement(
    "select",
    { "aria-label": ariaLabel, value, onChange: (event) => onChange(event.target.value) },
    value === "" ? React.createElement("option", { value: "" }, placeholder) : null,
    ...options.map((option) => React.createElement("option", { key: option.value, value: option.value }, option.label)),
  );
});
jest.mock("../../hooks/useLogout", () => ({ useLogout: () => ({ logout: mockLogout, logoutConfirmation: null }) }));
jest.mock("../../hooks/useScreen", () => ({ useIsPhone: () => mockIsPhone }));
jest.mock("../../utils/analytics", () => ({ REOPEN_COOKIE_PREFERENCES_EVENT: "reopen-cookie-preferences" }));
jest.mock("../../services/blocks", () => ({ getBlockedUsers: jest.fn(() => Promise.resolve([])), unblockUser: jest.fn() }));
jest.mock("../../services/users", () => ({ changePassword: jest.fn(), deleteMyAccount: jest.fn(), exportMyData: jest.fn() }));
jest.mock("../../store/auth/authActions", () => ({ logoutUser: jest.fn() }));
jest.mock("../../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "user-1", username: "jane" }) }));
jest.mock("../../store/user/userInfoActions", () => ({ setUserInfo: (id) => ({ type: "setUserInfo", id }) }));
jest.mock("../../store/user/userInfoSelectors", () => ({
  selectMe: () => mockMe,
  selectMeLoading: () => false,
}));
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("@tobeatraveller/shared/src/utils/schemasValidation.js"),
  ...jest.requireActual("@tobeatraveller/shared/src/utils/apiErrorMessages.js"),
  ...jest.requireActual("@tobeatraveller/shared/src/utils/roles.js"),
  changeUnverifiedEmail: jest.fn(),
  translateValidationMessage: (t, message) => t(message),
  selectBillingConfirmedOff: () => true,
  selectWebPushPublicKey: () => null,
  getApiUrl: () => "https://api.example.com",
  APP_LANGUAGES: [],
  fetchNotificationPreferences: jest.fn(),
  toAppLanguage: (language) => language,
  updateNotificationPreferences: jest.fn(),
}));

jest.mock("../../hooks/useInstallApp", () => ({
  ...jest.requireActual("../../hooks/useInstallApp"),
  useInstallApp: jest.fn(() => ({ mode: "unavailable", canInstall: false, install: jest.fn(), installSteps: null, closeInstallSteps: jest.fn() })),
}));

import toast from "react-hot-toast";
import { useInstallApp } from "../../hooks/useInstallApp";
import { changeUnverifiedEmail, fetchNotificationPreferences } from "@tobeatraveller/shared";
import { changePassword, deleteMyAccount, exportMyData } from "../../services/users";
import Settings from "./Settings";

const submitNewPassword = async (newPassword) => {
  render(<MemoryRouter><Settings /></MemoryRouter>);
  await userEvent.click(await screen.findByRole("button", { name: /editProfile.changePassword$/ }));
  await userEvent.type(screen.getByLabelText("editProfile.currentPasswordLabel"), "old-password");
  await userEvent.type(screen.getByLabelText("editProfile.newPasswordLabel"), newPassword);
  await userEvent.click(screen.getAllByRole("button", { name: "editProfile.changePassword" }).at(-1));
};

describe("Settings: changing the password", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchNotificationPreferences.mockResolvedValue({
      pushEnabled: false, notifyOnComment: true, notifyOnLike: true, notifyOnFollow: true, notifyOnFriendStamps: false,
    });
    changePassword.mockResolvedValue({});
  });

  // Regression-in-waiting: it asked for 6 here while signing up and resetting ask for 8.
  it("asks for 8 characters, like signing up, and does not send a shorter one", async () => {
    await submitNewPassword("abcdefg");

    expect(await screen.findByText("validation.passwordMin")).toBeInTheDocument();
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("does not take a password made of spaces", async () => {
    await submitNewPassword("        ");

    expect(await screen.findByText("validation.passwordMin")).toBeInTheDocument();
    expect(changePassword).not.toHaveBeenCalled();
  });

  // Regression-in-waiting: it was a loose group of inputs, so Enter did nothing and the browser could not offer its saved password.
  it("sends the change with Enter, and marks the fields for the password manager", async () => {
    await submitNewPassword("abcdefgh");
    await waitFor(() => expect(changePassword).toHaveBeenCalledTimes(1));
    changePassword.mockClear();
    await userEvent.click(screen.getAllByRole("button", { name: /editProfile.changePassword$/ })[0]);

    expect(screen.getByLabelText("editProfile.currentPasswordLabel")).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByLabelText("editProfile.newPasswordLabel")).toHaveAttribute("autocomplete", "new-password");
    await userEvent.type(screen.getByLabelText("editProfile.currentPasswordLabel"), "old-password");
    await userEvent.type(screen.getByLabelText("editProfile.newPasswordLabel"), "abcdefgh{Enter}");

    await waitFor(() => expect(changePassword).toHaveBeenCalledWith({ currentPassword: "old-password", newPassword: "abcdefgh" }));
  });

  // Regression: the API's English text was shown as it came.
  it("says a wrong current password in the person's language", async () => {
    changePassword.mockRejectedValue(Object.assign(new Error("Current password is incorrect"), { status: 400, field: "currentPassword", apiMessage: "Current password is incorrect" }));
    await submitNewPassword("abcdefgh");

    expect(await screen.findByText("auth.wrongCurrentPassword")).toBeInTheDocument();
  });

  it("changes it with 8 characters", async () => {
    await submitNewPassword("abcdefgh");

    await waitFor(() => expect(changePassword).toHaveBeenCalledWith({ currentPassword: "old-password", newPassword: "abcdefgh" }));
    expect(toast.success).toHaveBeenCalledWith("editProfile.passwordChanged");
  });
});

describe("Settings: notification preferences", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMe = { id: "user-1", username: "jane", email: "jane@example.com" };
  });

  // Regression-in-waiting: a failed load left a heading with nothing under it and a toast that was gone in seconds.
  it("says they could not be loaded and lets them try again", async () => {
    fetchNotificationPreferences.mockRejectedValueOnce(new Error("Network error"));
    fetchNotificationPreferences.mockResolvedValueOnce({
      pushEnabled: false, notifyOnComment: true, notifyOnLike: true, notifyOnFollow: true, notifyOnFriendStamps: false, notifyOnTripReminders: true,
    });
    render(<MemoryRouter><Settings /></MemoryRouter>);

    expect(await screen.findByText("errors.notificationPreferencesLoadFailed")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "common.retry" }));

    expect(await screen.findByText("settings.notifyOnComment")).toBeInTheDocument();
    expect(screen.queryByText("errors.notificationPreferencesLoadFailed")).not.toBeInTheDocument();
  });
});

describe("Settings: correcting an email that was never confirmed", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchNotificationPreferences.mockResolvedValue({ pushEnabled: false, notifyOnComment: true });
    changeUnverifiedEmail.mockResolvedValue({});
    mockMe = { id: "user-1", username: "jane", email: "jane@exmaple.com", emailVerified: false };
  });

  afterEach(() => {
    mockMe = { id: "user-1", username: "jane", email: "jane@example.com" };
  });

  it("offers it only to whoever has not confirmed", async () => {
    mockMe = { ...mockMe, emailVerified: true };
    render(<MemoryRouter><Settings /></MemoryRouter>);

    await screen.findByText("settings.account");
    expect(screen.queryByRole("button", { name: /emailVerification.changeLink/ })).not.toBeInTheDocument();
  });

  it("sends the corrected address with the password and refreshes the profile", async () => {
    render(<MemoryRouter><Settings /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("button", { name: /emailVerification.changeLink/ }));
    await userEvent.type(screen.getByLabelText("emailVerification.newEmailLabel"), " jane@example.com ");
    await userEvent.type(screen.getByLabelText("emailVerification.passwordLabel"), "secret-pass{Enter}");

    await waitFor(() => expect(changeUnverifiedEmail).toHaveBeenCalledWith({ email: "jane@example.com", currentPassword: "secret-pass" }));
    expect(mockDispatch).toHaveBeenCalledWith({ type: "setUserInfo", id: "user-1" });
    expect(toast.success).toHaveBeenCalled();
  });

  it("says why it failed and keeps the form open", async () => {
    changeUnverifiedEmail.mockRejectedValue(Object.assign(new Error("Email already in use"), { status: 409, field: "email", apiMessage: "Email already in use" }));
    render(<MemoryRouter><Settings /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("button", { name: /emailVerification.changeLink/ }));
    await userEvent.type(screen.getByLabelText("emailVerification.newEmailLabel"), "taken@example.com");
    await userEvent.type(screen.getByLabelText("emailVerification.passwordLabel"), "secret-pass{Enter}");

    expect(await screen.findByText("auth.emailInUse")).toBeInTheDocument();
    expect(screen.getByLabelText("emailVerification.newEmailLabel")).toBeInTheDocument();
  });
});

describe("Settings: where the plan and the invitations are", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchNotificationPreferences.mockResolvedValue({ pushEnabled: false, notifyOnComment: true });
  });

  it("leads to the subscription and to inviting friends", async () => {
    render(<MemoryRouter><Settings /></MemoryRouter>);

    expect(await screen.findByRole("link", { name: /settings.plans/ })).toHaveAttribute("href", "/subscription");
    expect(screen.getByRole("link", { name: /settings.inviteFriends$/ })).toHaveAttribute("href", "/invite");
  });

  it("leads to editing what others see of the profile", async () => {
    render(<MemoryRouter><Settings /></MemoryRouter>);

    expect(await screen.findByRole("link", { name: /profile.editProfile/ })).toHaveAttribute("href", "/profile/edit/user-1");
  });
});

// As parseError leaves it: the API's own words in apiMessage.
const refusedWith = (status, message, field) => Object.assign(new Error(message), { status, field, apiMessage: message });

// Regression: a session alone was enough to delete the account or download all its data.
describe("Settings: confirming with the password", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMe = { id: "user-1", username: "jane", email: "jane@example.com" };
    fetchNotificationPreferences.mockResolvedValue({
      pushEnabled: false, notifyOnComment: true, notifyOnLike: true, notifyOnFollow: true, notifyOnFriendStamps: false,
    });
  });

  const openDelete = async () => {
    render(<MemoryRouter><Settings /></MemoryRouter>);
    await userEvent.click(await screen.findByRole("button", { name: /^editProfile.deleteAccount/ }));
  };
  const deleteButton = () => screen.getAllByRole("button", { name: "editProfile.deleteAccount" }).at(-1);

  it("does not delete the account until the password is typed too", async () => {
    await openDelete();
    await userEvent.type(screen.getByLabelText("editProfile.deleteTypeWord"), "editprofile.deleteword ");

    expect(deleteButton()).toBeDisabled();
    await userEvent.type(screen.getByLabelText("editProfile.currentPasswordLabel"), "my-password");
    await userEvent.click(deleteButton());

    await waitFor(() => expect(deleteMyAccount).toHaveBeenCalledWith("my-password"));
  });

  it("does not delete the account until the word is typed", async () => {
    await openDelete();
    await userEvent.type(screen.getByLabelText("editProfile.currentPasswordLabel"), "my-password");

    expect(deleteButton()).toBeDisabled();
  });

  it("offers to download the data from the window that deletes the account", async () => {
    await openDelete();

    await userEvent.click(screen.getAllByRole("button", { name: "editProfile.downloadData" }).at(-1));

    expect(screen.getByRole("dialog", { name: "editProfile.downloadData" })).toBeInTheDocument();
    expect(screen.queryByLabelText("editProfile.deleteTypeWord")).not.toBeInTheDocument();
  });

  it("says the password is wrong in the dialog, so it can be typed again", async () => {
    deleteMyAccount.mockRejectedValue(refusedWith(400, "Current password is incorrect", "currentPassword"));
    await openDelete();
    await userEvent.type(screen.getByLabelText("editProfile.deleteTypeWord"), "editprofile.deleteword ");
    await userEvent.type(screen.getByLabelText("editProfile.currentPasswordLabel"), "wrong");
    await userEvent.click(deleteButton());

    expect(await screen.findByText("auth.wrongCurrentPassword")).toBeInTheDocument();
    expect(screen.getByLabelText("editProfile.currentPasswordLabel")).toBeInTheDocument();
  });

  it("asks for the password before downloading the data, and sends it", async () => {
    exportMyData.mockResolvedValue(new Blob(["{}"]));
    URL.createObjectURL = jest.fn(() => "blob:x");
    URL.revokeObjectURL = jest.fn();
    jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<MemoryRouter><Settings /></MemoryRouter>);
    await userEvent.click(await screen.findByRole("button", { name: /^editProfile.downloadData/ }));

    expect(exportMyData).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText("editProfile.currentPasswordLabel"), "my-password{Enter}");

    await waitFor(() => expect(exportMyData).toHaveBeenCalledWith("my-password"));
  });

  it("says when there have been too many wrong passwords", async () => {
    exportMyData.mockRejectedValue(refusedWith(429, "Too many attempts, please try again later."));
    render(<MemoryRouter><Settings /></MemoryRouter>);
    await userEvent.click(await screen.findByRole("button", { name: /^editProfile.downloadData/ }));
    await userEvent.type(screen.getByLabelText("editProfile.currentPasswordLabel"), "wrong{Enter}");

    expect(await screen.findByText("auth.tooManyAttempts")).toBeInTheDocument();
  });
});

describe("Settings: an account made with Google, with no password", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMe = { id: "user-1", username: "jane", email: "jane@gmail.com", hasPassword: false };
    sessionStorage.clear();
    fetchNotificationPreferences.mockResolvedValue({
      pushEnabled: false, notifyOnComment: true, notifyOnLike: true, notifyOnFollow: true, notifyOnFriendStamps: false,
    });
  });
  afterAll(() => { mockMe = { id: "user-1", username: "jane", email: "jane@example.com" }; });

  const openDelete = async (path = "/settings") => {
    render(<MemoryRouter initialEntries={[path]}><Settings /></MemoryRouter>);
    await userEvent.click(await screen.findByRole("button", { name: /^editProfile.deleteAccount/ }));
    await userEvent.type(screen.getByLabelText("editProfile.deleteTypeWord"), "editprofile.deleteword ");
  };
  const deleteButton = () => screen.getAllByRole("button", { name: "editProfile.deleteAccount" }).at(-1);

  // Regression: deleting the account asked for a password it never had.
  it("asks to confirm with Google instead of a password before deleting the account", async () => {
    await openDelete();

    expect(screen.queryByLabelText("editProfile.currentPasswordLabel")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "editProfile.confirmWithGoogle" }).getAttribute("href"))
      .toMatch(/\/auth\/google\?returnTo=%2Fsettings%3Fopen%3Ddelete&intent=confirm$/);
    expect(deleteButton()).toBeDisabled();
  });

  // Regression: coming back from Google left the dialog closed, to be found and opened again.
  it("opens the dialog again once back from confirming with Google, and deletes the account", async () => {
    deleteMyAccount.mockResolvedValue({});
    render(<StrictMode><MemoryRouter initialEntries={["/settings?open=delete&google=confirmed"]}><Settings /></MemoryRouter></StrictMode>);

    await userEvent.type(await screen.findByLabelText("editProfile.deleteTypeWord"), "EDITPROFILE.DELETEWORD");
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith("editProfile.confirmedWithGoogle");
    await userEvent.click(deleteButton());

    await waitFor(() => expect(deleteMyAccount).toHaveBeenCalled());
  });

  it("still counts the confirmation after reloading the page, while it lasts", async () => {
    sessionStorage.setItem("googleConfirmed", JSON.stringify({ userId: "user-1", until: Date.now() + 60 * 1000 }));

    await openDelete();

    expect(screen.queryByRole("link", { name: "editProfile.confirmWithGoogle" })).not.toBeInTheDocument();
    expect(deleteButton()).toBeEnabled();
  });

  it("asks again once the confirmation has run out", async () => {
    sessionStorage.setItem("googleConfirmed", JSON.stringify({ userId: "user-1", until: Date.now() - 1000 }));

    await openDelete();

    expect(screen.getByRole("link", { name: "editProfile.confirmWithGoogle" })).toBeInTheDocument();
  });

  // Regression guard: another account signed in later on the same tab was shown as confirmed.
  it("does not count a confirmation another account made on this tab", async () => {
    sessionStorage.setItem("googleConfirmed", JSON.stringify({ userId: "user-2", until: Date.now() + 60 * 1000 }));

    await openDelete();

    expect(screen.getByRole("link", { name: "editProfile.confirmWithGoogle" })).toBeInTheDocument();
    expect(deleteButton()).toBeDisabled();
  });

  // Regression: with the dialog left open past the confirmation, it asked for a password the account does not have.
  it("says the confirmation ran out, and offers it again, when the API no longer takes it", async () => {
    sessionStorage.setItem("googleConfirmed", JSON.stringify({ userId: "user-1", until: Date.now() + 60 * 1000 }));
    deleteMyAccount.mockRejectedValue(refusedWith(400, "validation.currentPasswordRequired"));
    await openDelete();

    await userEvent.click(deleteButton());

    expect(await screen.findByText("editProfile.googleConfirmExpired")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "editProfile.confirmWithGoogle" })).toBeInTheDocument();
  });

  it("says what went wrong, keeping the confirmation, when something else failed", async () => {
    sessionStorage.setItem("googleConfirmed", JSON.stringify({ userId: "user-1", until: Date.now() + 60 * 1000 }));
    deleteMyAccount.mockRejectedValue(refusedWith(503, "Service unavailable"));
    await openDelete();

    await userEvent.click(deleteButton());

    expect(await screen.findByRole("alert")).not.toHaveTextContent("editProfile.googleConfirmExpired");
    expect(screen.queryByRole("link", { name: "editProfile.confirmWithGoogle" })).not.toBeInTheDocument();
  });

  it("says so when confirming with Google did not work", async () => {
    render(<MemoryRouter initialEntries={["/settings?google=failed"]}><Settings /></MemoryRouter>);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("editProfile.googleConfirmFailed"));
  });

  it("offers to create a password instead of changing one", async () => {
    render(<MemoryRouter><Settings /></MemoryRouter>);

    expect(await screen.findByRole("link", { name: /editProfile.setPassword/ })).toHaveAttribute("href", "/forgot-password");
    expect(screen.queryByRole("button", { name: /^editProfile.changePassword/ })).not.toBeInTheDocument();
  });
});

describe("Settings: installing the app", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchNotificationPreferences.mockResolvedValue({ pushEnabled: false });
  });

  it("offers it where this browser can install it", async () => {
    const install = jest.fn();
    useInstallApp.mockReturnValue({ mode: "prompt", canInstall: true, install, installSteps: null, closeInstallSteps: jest.fn() });
    render(<MemoryRouter><Settings /></MemoryRouter>);

    await userEvent.click(screen.getByRole("button", { name: /installApp.title/ }));

    expect(install).toHaveBeenCalled();
  });

  it("says why it cannot be installed instead of hiding it", async () => {
    useInstallApp.mockReturnValue({ mode: "unavailable", canInstall: false, install: jest.fn(), installSteps: null, closeInstallSteps: jest.fn() });

    render(<MemoryRouter><Settings /></MemoryRouter>);

    expect(await screen.findByText("installApp.unavailableHint")).toBeInTheDocument();
    await waitFor(() => expect(fetchNotificationPreferences).toHaveBeenCalled());
  });

  it("does not call it impossible where the browser may still offer it", async () => {
    useInstallApp.mockReturnValue({ mode: "not-offered", canInstall: false, install: jest.fn(), installSteps: null, closeInstallSteps: jest.fn() });

    render(<MemoryRouter><Settings /></MemoryRouter>);

    expect(await screen.findByText("installApp.notOfferedHint")).toBeInTheDocument();
    await waitFor(() => expect(fetchNotificationPreferences).toHaveBeenCalled());
  });

  it("says it is already installed on this device", async () => {
    useInstallApp.mockReturnValue({ mode: "installed", canInstall: false, install: jest.fn(), installSteps: null, closeInstallSteps: jest.fn() });

    render(<MemoryRouter><Settings /></MemoryRouter>);

    expect(await screen.findByText("installApp.installedHint")).toBeInTheDocument();
    await waitFor(() => expect(fetchNotificationPreferences).toHaveBeenCalled());
  });
});

describe("Settings: signing out", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchNotificationPreferences.mockResolvedValue({ pushEnabled: false });
  });
  afterEach(() => { mockIsPhone = true; });

  it("is here on a phone, where there is no menu at the top", async () => {
    render(<MemoryRouter><Settings /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("button", { name: "auth.logout" }));

    expect(mockLogout).toHaveBeenCalled();
  });

  it("is only in the menu at the top on a wider screen", async () => {
    mockIsPhone = false;
    render(<MemoryRouter><Settings /></MemoryRouter>);

    await screen.findByText("settings.account");
    expect(screen.queryByRole("button", { name: "auth.logout" })).not.toBeInTheDocument();
  });
});

describe("Settings: the way in to the internal panel", () => {
  const traveller = { id: "user-1", username: "jane", email: "jane@example.com" };
  const panelLink = () => screen.queryByRole("link", { name: "admin.dashboardTitle" });
  const open = () => render(<MemoryRouter><Settings /></MemoryRouter>);

  afterEach(() => {
    mockMe = traveller;
    mockIsPhone = true;
  });

  it("is there for the team on a phone, where the menu has no room for it", () => {
    mockMe = { ...traveller, role: "superadmin" };
    open();

    expect(panelLink()).toHaveAttribute("href", "/internal");
  });

  it("is not there for a traveller, nor twice on a wider screen", () => {
    const { unmount } = open();
    expect(panelLink()).not.toBeInTheDocument();
    unmount();

    mockMe = { ...traveller, role: "superadmin" };
    mockIsPhone = false;
    open();
    expect(panelLink()).not.toBeInTheDocument();
  });
});
