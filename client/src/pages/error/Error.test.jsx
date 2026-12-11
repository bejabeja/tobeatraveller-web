import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Error from "./Error";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

describe("Error", () => {
  // Regression: it set its own title and, once a retry loaded the page, left the default title behind.
  it("leaves the title of the page it is shown in as it was after a retry", () => {
    document.title = "Comunidad - ToBeATraveller";
    const { unmount } = render(<MemoryRouter><Error onRetry={() => {}} /></MemoryRouter>);

    unmount();

    expect(document.title).toBe("Comunidad - ToBeATraveller");
  });

  it("offers to try again when the page can be asked for again", () => {
    render(<MemoryRouter><Error onRetry={() => {}} /></MemoryRouter>);

    expect(screen.getByRole("heading", { level: 1, name: "errors.title" })).toBeInTheDocument();
    expect(screen.getByRole("button")).toBeInTheDocument();
  });
});
