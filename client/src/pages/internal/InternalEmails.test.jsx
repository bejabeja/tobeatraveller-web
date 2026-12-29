import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { chooseOption } from "../../testUtils/chooseOption";

let mockRole;
jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("../../../../shared/src/utils/roles.js"),
  ...jest.requireActual("../../../../shared/src/utils/constants/languages.js"),
  normalizeSearchText: (text) => text.toLowerCase(),
}));
jest.mock("../../services/emailPreviews", () => ({ getEmailPreviews: jest.fn() }));
jest.mock("../../components/featureLoadState/FeatureLoadState", () => ({ onRetry }) => <button onClick={onRetry}>retry</button>);
jest.mock("../../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "a1", role: mockRole }) }));
jest.mock("../../store/user/userInfoSelectors", () => ({ selectMe: () => null }));

import { getEmailPreviews } from "../../services/emailPreviews";
import InternalDashboard from "./InternalDashboard";
import InternalEmails from "./InternalEmails";

const emailsIn = (language) => ({
  emails: ["welcome", "accountDeleted"].map((id) => ({ id, subject: `${id} ${language}`, html: `<html><head></head><body>${id}</body></html>` })),
});

const open = () => render(
  <MemoryRouter initialEntries={["/internal/emails"]}>
    <Routes>
      <Route path="/internal" element={<InternalDashboard />}>
        <Route path="emails" element={<InternalEmails />} />
        <Route path="users" element={<p>users page</p>} />
      </Route>
    </Routes>
  </MemoryRouter>,
);

describe("InternalEmails", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRole = "superadmin";
    getEmailPreviews.mockImplementation((language) => Promise.resolve(emailsIn(language)));
  });

  it("shows the email chosen, in a frame that cannot run scripts", async () => {
    open();
    await screen.findByText("welcome es");

    chooseOption(screen.getByRole("combobox", { name: /admin.emailsChoose/ }), "accountDeleted");

    expect(screen.getByText("accountDeleted es")).toBeInTheDocument();
    const frame = screen.getByTitle("admin.emailNames.accountDeleted");
    expect(frame).toHaveAttribute("sandbox", "allow-same-origin");
    expect(frame.getAttribute("srcdoc")).toContain("accountDeleted");
  });

  it("keeps the same email open when the language changes", async () => {
    open();
    await screen.findByText("welcome es");
    chooseOption(screen.getByRole("combobox", { name: /admin.emailsChoose/ }), "accountDeleted");

    chooseOption(screen.getByRole("combobox", { name: /settings.language/ }), "fr");

    expect(await screen.findByText("accountDeleted fr")).toBeInTheDocument();
  });

  it("offers to try again when the emails cannot be loaded", async () => {
    getEmailPreviews.mockRejectedValueOnce(new Error("boom"));
    open();

    fireEvent.click(await screen.findByText("retry"));

    expect(await screen.findByText("welcome es")).toBeInTheDocument();
  });

  it("sends an admin who is not superadmin to the users, without the tab or asking for the emails", async () => {
    mockRole = "admin";
    open();

    await waitFor(() => expect(screen.getByText("users page")).toBeInTheDocument());
    expect(screen.queryByText("admin.emailsTitle")).not.toBeInTheDocument();
    expect(getEmailPreviews).not.toHaveBeenCalled();
  });
});
