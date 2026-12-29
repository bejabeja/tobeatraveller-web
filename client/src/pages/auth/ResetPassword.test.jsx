import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const mockDispatch = jest.fn((action) => action);
jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch }));
const mockT = (key, vars) => (vars?.email ? `${key}: ${vars.email}` : key);
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT }) }));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: jest.fn() }));
jest.mock("../../components/navbar/LanguageSwitcher", () => () => null);
jest.mock("../../store/auth/authActions", () => ({ setNewPassword: jest.fn() }));
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("@tobeatraveller/shared"),
  checkPasswordResetLink: jest.fn(),
}));

import { checkPasswordResetLink } from "@tobeatraveller/shared";
import { setNewPassword } from "../../store/auth/authActions";
import ResetPassword from "./ResetPassword";

const failure = (status) => Object.assign(new Error("failed"), { status });

const renderAt = (path = "/reset-password?token=abc") => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/" element={<p>home</p>} />
    </Routes>
  </MemoryRouter>
);

const save = async () => {
  await userEvent.type(await screen.findByLabelText("auth.newPasswordLabel"), "secret123");
  await userEvent.click(screen.getByRole("button", { name: "auth.newPasswordSave" }));
};

beforeEach(() => {
  jest.clearAllMocks();
  checkPasswordResetLink.mockResolvedValue({ email: "jane@example.com" });
  setNewPassword.mockResolvedValue(undefined);
});

it("says whose password it is, and goes in once it is saved", async () => {
  renderAt();

  expect(await screen.findByText("auth.newPasswordFor: jane@example.com")).toBeInTheDocument();
  await save();

  expect(setNewPassword).toHaveBeenCalledWith("abc", "secret123");
  expect(await screen.findByText("home")).toBeInTheDocument();
});

it.each([
  ["is out of date", "/reset-password?token=abc"],
  ["came without its token", "/reset-password"],
])("offers another link, before asking for a password, when this one %s", async (_name, path) => {
  checkPasswordResetLink.mockRejectedValue(failure(404));

  renderAt(path);

  expect(await screen.findByRole("link", { name: "auth.linkExpiredAsk" })).toHaveAttribute("href", "/forgot-password");
  expect(screen.queryByLabelText("auth.newPasswordLabel")).not.toBeInTheDocument();
});

it("offers another link when this one was spent meanwhile", async () => {
  setNewPassword.mockRejectedValue(failure(404));

  renderAt();
  await save();

  expect(await screen.findByRole("link", { name: "auth.linkExpiredAsk" })).toBeInTheDocument();
});

it("lets them try when the link could not be checked, and says what failed", async () => {
  checkPasswordResetLink.mockRejectedValue(failure(500));
  setNewPassword.mockRejectedValue(failure(500));

  renderAt();
  await save();

  await waitFor(() => expect(screen.getByText("errors.somethingWrong")).toBeInTheDocument());
});
