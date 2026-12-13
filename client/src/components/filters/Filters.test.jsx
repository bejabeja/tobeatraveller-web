import { act, fireEvent, render, screen } from "@testing-library/react";
import Filters from "./Filters";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

describe("Filters", () => {
  // On a phone the toggle shows only its icon: its name has to come from
  // the label, for screen readers.
  it("names the filters toggle and opens the advanced filters", () => {
    render(<Filters onChange={jest.fn()} />);

    const toggle = screen.getByRole("button", { name: "explore.filters" });
    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  it("names the categories in the app language", () => {
    render(<Filters onChange={jest.fn()} />);

    expect(screen.getByRole("button", { name: /tripCategories.adventure/ })).toBeInTheDocument();
  });

  it("offers no party or romantic filter, which too few van trips have", () => {
    render(<Filters onChange={jest.fn()} />);

    expect(screen.queryByRole("button", { name: /tripCategories.party/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /tripCategories.romantic/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /tripCategories.family/ })).toBeInTheDocument();
  });

  // Regression: the panel handed back the values it opened with, so Explore searched twice on every visit.
  it("does not report the values it opens with", () => {
    jest.useFakeTimers();
    const onChange = jest.fn();
    render(<Filters onChange={onChange} defaultValues={{ category: "adventure" }} />);

    act(() => { jest.advanceTimersByTime(400); });

    expect(onChange).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  describe("trips in a vehicle", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const lastFilters = (onChange) => onChange.mock.calls.at(-1)[0];

    it("narrows the search to them and says it is on", () => {
      const onChange = jest.fn();
      render(<Filters onChange={onChange} />);

      fireEvent.click(screen.getByRole("button", { name: /explore.withVehicle/ }));
      act(() => { jest.advanceTimersByTime(400); });

      expect(lastFilters(onChange).withVehicle).toBe("true");
      expect(screen.getByRole("button", { name: /explore.withVehicle/ })).toHaveAttribute("aria-pressed", "true");
    });

    it("goes back to every trip when pressed again", () => {
      const onChange = jest.fn();
      render(<Filters onChange={onChange} defaultValues={{ withVehicle: "true" }} />);

      fireEvent.click(screen.getByRole("button", { name: /explore.withVehicle/ }));
      act(() => { jest.advanceTimersByTime(400); });

      expect(lastFilters(onChange).withVehicle).toBe("");
    });

    it("keeps the category it was combined with", () => {
      const onChange = jest.fn();
      render(<Filters onChange={onChange} defaultValues={{ category: "adventure" }} />);

      fireEvent.click(screen.getByRole("button", { name: /explore.withVehicle/ }));
      act(() => { jest.advanceTimersByTime(400); });

      expect(lastFilters(onChange)).toMatchObject({ withVehicle: "true", category: "adventure" });
    });
  });

  describe("every trip", () => {
    // Regression: Explore opens on the trips in a vehicle, and "All" was lit beside them as if nothing narrowed the list.
    it("is not lit while the trips in a vehicle are what is shown", () => {
      render(<Filters onChange={jest.fn()} defaultValues={{ withVehicle: "true" }} />);

      expect(screen.getByRole("button", { name: "explore.all" })).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByRole("button", { name: /explore.withVehicle/ })).toHaveAttribute("aria-pressed", "true");
    });

    it("is lit when nothing narrows the list", () => {
      render(<Filters onChange={jest.fn()} />);

      expect(screen.getByRole("button", { name: "explore.all" })).toHaveAttribute("aria-pressed", "true");
    });

    it("drops the van filter and the category when pressed", () => {
      jest.useFakeTimers();
      const onChange = jest.fn();
      render(<Filters onChange={onChange} defaultValues={{ withVehicle: "true", category: "family" }} />);

      fireEvent.click(screen.getByRole("button", { name: "explore.all" }));
      act(() => { jest.advanceTimersByTime(400); });

      expect(onChange.mock.calls.at(-1)[0]).toMatchObject({ withVehicle: "", category: "" });
      jest.useRealTimers();
    });
  });
});
