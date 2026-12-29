import { render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { QUICK_ADD_STATE, useQuickAdd } from "./useQuickAdd";

const Tool = ({ onAdd, isReady }) => {
  useQuickAdd(onAdd, isReady);
  return <p>state: {JSON.stringify(useLocation().state)}</p>;
};
const renderTool = (state, props) => {
  const tool = (toolProps) => <MemoryRouter initialEntries={[{ pathname: "/van-log", state }]}><Tool {...toolProps} /></MemoryRouter>;
  const { rerender } = render(tool(props));
  return (nextProps) => rerender(tool(nextProps));
};

it("opens the form once, and forgets it was asked for", () => {
  const onAdd = jest.fn();

  renderTool(QUICK_ADD_STATE, { onAdd });

  expect(onAdd).toHaveBeenCalledTimes(1);
  expect(screen.getByText("state: null")).toBeInTheDocument();
});

it("waits until the tool is ready", () => {
  const onAdd = jest.fn();
  const update = renderTool(QUICK_ADD_STATE, { onAdd, isReady: false });
  expect(onAdd).not.toHaveBeenCalled();

  update({ onAdd, isReady: true });

  expect(onAdd).toHaveBeenCalledTimes(1);
});

it("opens nothing for someone who only comes to look", () => {
  const onAdd = jest.fn();

  renderTool(null, { onAdd });

  expect(onAdd).not.toHaveBeenCalled();
});
