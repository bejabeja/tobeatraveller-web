import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

let mockMe = { id: "user-1", name: "Ana", email: "ana@example.com" };
let mockBillingOff = true;
let mockAuthUser = { id: "user-1" };

jest.mock("react-redux", () => ({
  useSelector: (selector) => selector(),
  useDispatch: () => jest.fn(),
}));
jest.mock("../../store/auth/authSelectors", () => ({ selectAuthUser: () => mockAuthUser }));
jest.mock("../../store/user/userInfoSelectors", () => ({ selectMe: () => mockMe, selectMeLoading: () => false }));
jest.mock("../../store/user/userInfoActions", () => ({ setUserInfo: jest.fn() }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { resolvedLanguage: "es" } }),
}));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: jest.fn() }));
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("@tobeatraveller/shared"),
  sendContact: jest.fn(),
  selectBillingConfirmedOff: () => mockBillingOff,
}));

import { sendContact } from "@tobeatraveller/shared";
import Contact from "./Contact";

const LONG_ENOUGH_MESSAGE = "Me cobraron dos veces";

const renderPage = () => render(<MemoryRouter><Contact /></MemoryRouter>);

const send = (user) => user.click(screen.getByRole("button", { name: "feedback.submit" }));
const writeAndSend = async (user) => {
  await user.type(screen.getByLabelText("contact.yourMessage"), LONG_ENOUGH_MESSAGE);
  await send(user);
};

describe("Contact", () => {
  beforeEach(() => {
    mockMe = { id: "user-1", username: "ana", name: "Ana", email: "ana@example.com" };
    mockAuthUser = { id: "user-1" };
    sendContact.mockReset().mockResolvedValue({ message: "Message sent" });
  });

  it("sends what it is about and the message, from the account of whoever is signed in", async () => {
    const user = userEvent.setup();
    renderPage();

    expect(screen.queryByLabelText("contact.yourEmail")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "contact.kindIdea" }));
    await writeAndSend(user);

    expect(await screen.findByText("contact.sent")).toBeInTheDocument();
    expect(sendContact).toHaveBeenCalledWith({
      name: "ana",
      email: "ana@example.com",
      reason: "idea",
      subject: "contact.kindIdea",
      message: LONG_ENOUGH_MESSAGE,
      language: "es",
    });
  });

  it("asks who they are to whoever has no account", async () => {
    mockMe = null;
    mockAuthUser = null;
    const user = userEvent.setup();
    renderPage();

    await writeAndSend(user);
    expect(await screen.findByText("validation.emailInvalid")).toBeInTheDocument();
    expect(sendContact).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("contact.yourName"), "Leo");
    await user.type(screen.getByLabelText("contact.yourEmail"), "leo@example.com");
    await send(user);
    await waitFor(() => expect(sendContact).toHaveBeenCalledWith(expect.objectContaining({ name: "Leo", email: "leo@example.com", reason: "other" })));
  });

  it("ties the error to its field, so it is announced with it", async () => {
    const user = userEvent.setup();
    renderPage();

    await send(user);

    const message = screen.getByLabelText("contact.yourMessage");
    await waitFor(() => expect(message).toHaveAttribute("aria-invalid", "true"));
    expect(document.getElementById(message.getAttribute("aria-describedby"))).toHaveTextContent("validation.messageMin");
  });

  it("offers writing by email from the start, not only after a failure", () => {
    renderPage();

    expect(screen.getByRole("link", { name: /tobeatravellercompany@gmail.com/ })).toHaveAttribute("href", "mailto:tobeatravellercompany@gmail.com");
  });

  it("says it is free only while the API says nothing is charged", () => {
    const { unmount } = renderPage();
    expect(screen.getByText("contact.faq.price.question")).toBeInTheDocument();
    unmount();

    mockBillingOff = false;
    renderPage();
    expect(screen.queryByText("contact.faq.price.question")).not.toBeInTheDocument();
    mockBillingOff = true;
  });

  // Regression: the limit answers 429, and telling someone "something went wrong, try again"
  // makes them keep retrying into it.
  it("says they sent too many messages, not that something went wrong, when the limit is reached", async () => {
    sendContact.mockRejectedValue(Object.assign(new Error("Too many contact messages"), { status: 429 }));
    const user = userEvent.setup();
    renderPage();

    await writeAndSend(user);

    expect(await screen.findByText(/contact.rateLimited/)).toBeInTheDocument();
    expect(screen.queryByText(/contact.errorMsg/)).not.toBeInTheDocument();
  });

  it("says something went wrong, and keeps what was written, when the send fails", async () => {
    sendContact.mockRejectedValue(Object.assign(new Error("boom"), { status: 500 }));
    const user = userEvent.setup();
    renderPage();

    await writeAndSend(user);

    expect(await screen.findByText(/contact.errorMsg/)).toBeInTheDocument();
    expect(screen.getByLabelText("contact.yourMessage")).toHaveValue(LONG_ENOUGH_MESSAGE);
  });
});
