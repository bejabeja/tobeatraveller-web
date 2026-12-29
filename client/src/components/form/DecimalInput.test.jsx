import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import DecimalInput from "./DecimalInput";

const Budget = ({ initial = null }) => {
  const [budget, setBudget] = useState(initial);
  return (
    <>
      <DecimalInput aria-label="budget" value={budget} onChange={setBudget} max={1000} />
      <p>saved:{String(budget)}</p>
      <button type="button" onClick={() => setBudget(640)}>AI estimate</button>
    </>
  );
};
const field = () => screen.getByRole("textbox", { name: "budget" });
const write = (value) => fireEvent.change(field(), { target: { value } });

it.each([["42,50", 42.5], ["42.50", 42.5], ["42,", 42], ["", null]])("reads %s, and leaves it as it was written", (written, amount) => {
  render(<Budget initial={7} />);

  write(written);

  expect(field()).toHaveValue(written);
  expect(screen.getByText(`saved:${amount}`)).toBeInTheDocument();
});

it("takes no letters, no negatives and no more than the most", () => {
  render(<Budget initial={7} />);

  write("7a");
  write("-7");
  expect(field()).toHaveValue("7");
  write("5000");

  expect(field()).toHaveValue("1000");
  expect(screen.getByText("saved:1000")).toBeInTheDocument();
});

it("shows an amount that arrives from elsewhere", () => {
  render(<Budget />);

  fireEvent.click(screen.getByRole("button", { name: "AI estimate" }));

  expect(field()).toHaveValue("640");
});
