import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, vars) => (vars ? `${key}:${vars.done}/${vars.total}` : key) }) }));

import FirstSteps from "./FirstSteps";

const renderSteps = (props) => render(<MemoryRouter><FirstSteps {...props} /></MemoryRouter>);

it("counts the account as done and puts the big button on planning a route", () => {
  renderSteps({ hasTrip: false, hasVan: false });

  expect(screen.getByText("firstSteps.progress:1/3")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "itinerary.planWithAIGo" })).toHaveClass("btn--primary");
  expect(screen.getByRole("link", { name: "firstSteps.add" })).toHaveAttribute("href", "/vehicle");
});

it("moves the big button to the van once they have a trip", () => {
  renderSteps({ hasTrip: true, hasVan: false });

  expect(screen.getByText("firstSteps.progress:2/3")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "firstSteps.addVan" })).toHaveClass("btn--primary");
  expect(screen.queryByRole("link", { name: "itinerary.planWithAIGo" })).not.toBeInTheDocument();
});
