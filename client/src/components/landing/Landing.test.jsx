import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

import Landing from "./Landing";

it("gives the two ways to start: an account, or looking at routes without one", () => {
  render(<MemoryRouter><Landing /></MemoryRouter>);

  expect(screen.getByRole("link", { name: "landing.create" })).toHaveAttribute("href", "/register");
  expect(screen.getByRole("link", { name: "landing.browse" })).toHaveAttribute("href", "/explore");
});
