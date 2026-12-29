import { render, screen } from "@testing-library/react";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("./Map", () => { throw new Error("no connection"); });

import TripMap from "./TripMap";

// Regression: the trip waited for the code of the map, and did not show at all without it.
it("shows the rest of the page at once, and says there is no map when it cannot be loaded", async () => {
  render(<><h1>Algarve</h1><TripMap places={[]} /></>);

  expect(screen.getByRole("heading", { name: "Algarve" })).toBeInTheDocument();
  expect(await screen.findByText("itinerary.noMap")).toBeInTheDocument();
});
