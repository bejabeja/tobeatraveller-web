import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, vars) => (vars?.email ? `${key}: ${vars.email}` : key) }) }));
jest.mock("react-hot-toast", () => ({ toast: { success: jest.fn() } }));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: jest.fn() }));
jest.mock("../../components/navbar/LanguageSwitcher", () => () => null);
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("../../../../shared/src/utils/schemasValidation.js"),
  ...jest.requireActual("../../../../shared/src/utils/apiErrorMessages.js"),
  forgotPassword: jest.fn(),
}));

import { toast } from "react-hot-toast";
import { forgotPassword } from "@tobeatraveller/shared";
import ForgotPassword from "./ForgotPassword";

describe("ForgotPassword", () => {
  beforeEach(() => {
    forgotPassword.mockReset().mockResolvedValue({});
  });

  it("says in place where the link went, without saying whether that email has an account", async () => {
    render(<MemoryRouter><ForgotPassword /></MemoryRouter>);

    await userEvent.type(screen.getByRole("textbox"), "jane@example.com{Enter}");

    expect(await screen.findByText("auth.recoverSent: jane@example.com")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("sends it again to the same address", async () => {
    render(<MemoryRouter><ForgotPassword /></MemoryRouter>);
    await userEvent.type(screen.getByRole("textbox"), "jane@example.com{Enter}");

    await userEvent.click(await screen.findByRole("button", { name: "auth.recoverSendAgain" }));

    expect(forgotPassword).toHaveBeenCalledTimes(2);
    expect(forgotPassword).toHaveBeenLastCalledWith("jane@example.com");
    expect(toast.success).toHaveBeenCalledWith("auth.recoverSentAgain");
  });

  // Regression: a failure on the server showed the request's own English.
  it("says the page's own message when the server failed and said nothing", async () => {
    forgotPassword.mockRejectedValue(Object.assign(new Error("Forgot password failed"), { status: 500 }));
    render(<MemoryRouter><ForgotPassword /></MemoryRouter>);

    await userEvent.type(screen.getByRole("textbox"), "jane@example.com{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent("errors.somethingWrong");
  });

  it("says too many requests in the person's language", async () => {
    const tooMany = "Too many attempts, please try again later.";
    forgotPassword.mockRejectedValue(Object.assign(new Error(tooMany), { status: 429, apiMessage: tooMany }));
    render(<MemoryRouter><ForgotPassword /></MemoryRouter>);

    await userEvent.type(screen.getByRole("textbox"), "jane@example.com{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent("auth.tooManyAttempts");
  });
});
