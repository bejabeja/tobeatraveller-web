import { useState } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import Filters from "./Filters";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));

const COUNTRIES = ["ES", "PT", "FR", "IT", "DE"].map((code) => ({ code }));

let current;
const Page = ({ initial = {}, ...props }) => {
  const [filters, setFilters] = useState(initial);
  current = filters;
  return <Filters filters={filters} onChange={setFilters} countries={COUNTRIES} total={3} {...props} />;
};

const pill = (name) => screen.getByRole("button", { name });

describe("Filters: countries and length", () => {
  it("offers the countries with most routes, in the reader's language", () => {
    render(<Page />);

    expect(pill("España")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Alemania" })).not.toBeInTheDocument();
  });

  it("keeps in sight a country that came in the address, to be able to take it off", () => {
    render(<Page initial={{ country: "DE" }} />);

    fireEvent.click(pill("Alemania"));

    expect(current.country).toBe("");
  });

  it("narrows to a country and a length together", () => {
    render(<Page />);

    fireEvent.click(pill("España"));
    fireEvent.click(pill("explore.upToFiveDays"));

    expect(current).toMatchObject({ country: "ES", durationMax: "5" });
    expect(pill("explore.allRoutes")).toHaveAttribute("aria-pressed", "false");
  });

  it("changes one length for the other instead of adding them up", () => {
    render(<Page initial={{ durationMax: "5" }} />);

    fireEvent.click(pill("explore.weekOrMore"));

    expect(current).toMatchObject({ durationMin: "7", durationMax: "" });
  });

  it("goes back to every route with one tap, keeping what was searched", () => {
    render(<Page initial={{ country: "ES", durationMin: "7", idealFor: "beaches", query: "ast" }} />);

    fireEvent.click(pill("explore.allRoutes"));

    expect(current).toEqual({ country: "", durationMin: "", durationMax: "", season: "", idealFor: "", query: "ast" });
  });
});

describe("Filters: the sheet", () => {
  const sheet = () => within(screen.getByRole("dialog"));
  const openSheet = () => fireEvent.click(pill("explore.filters"));

  it("narrows by season and by what the route is good for, and closes on seeing the routes", () => {
    render(<Page />);
    openSheet();

    fireEvent.click(sheet().getByRole("button", { name: "explore.summer" }));
    fireEvent.click(sheet().getByRole("button", { name: "explore.beaches" }));
    fireEvent.click(sheet().getByRole("button", { name: "explore.seeRoutes" }));

    expect(current).toMatchObject({ season: "summer", idealFor: "beaches" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("leaves the filters as they were when it is closed without seeing the routes", () => {
    render(<Page initial={{ country: "ES" }} />);
    openSheet();
    fireEvent.click(sheet().getByRole("button", { name: "explore.summer" }));

    fireEvent.click(sheet().getByRole("button", { name: "common.close" }));

    expect(current).toEqual({ country: "ES" });
  });

  it("reaches every country with routes, not only the first ones", () => {
    render(<Page />);
    openSheet();
    expect(sheet().queryByRole("button", { name: "Alemania" })).not.toBeInTheDocument();

    fireEvent.click(sheet().getByRole("button", { name: "explore.moreCountries" }));
    fireEvent.click(sheet().getByRole("button", { name: "Alemania" }));

    expect(current.country).toBe("DE");
  });

  it("counts on its button what is on and not lit outside", () => {
    render(<Page initial={{ durationMax: "5", idealFor: "nature" }} />);

    expect(pill("explore.filters")).toHaveTextContent("1");
  });
});

describe("Filters: typing", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const type = (text) => fireEvent.change(screen.getByRole("searchbox"), { target: { value: text } });
  const pause = () => act(() => { jest.advanceTimersByTime(400); });

  it("searches when the typing pauses, not on each letter", () => {
    render(<Page />);

    type("ast");
    expect(current.query).toBeUndefined();
    pause();

    expect(current.query).toBe("ast");
  });

  // What is typed arrives late: it must not undo a pill pressed meanwhile.
  it("keeps a country chosen while typing", () => {
    render(<Page />);

    type("ast");
    fireEvent.click(pill("España"));
    pause();

    expect(current).toMatchObject({ query: "ast", country: "ES" });
  });
});

// Regression: on the map there was no way to filter, only to search.
it("opens every filter also without its pills", () => {
  render(<Page withPills={false} initial={{ season: "summer" }} />);
  expect(screen.queryByRole("button", { name: "explore.allRoutes" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "explore.filters" }));

  expect(screen.getByRole("dialog")).toBeInTheDocument();
});
