import { act, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { useFocusOnNavigate } from "./useFocusOnNavigate";

let goTo;

const App = () => {
  const mainRef = useRef(null);
  useFocusOnNavigate(mainRef);
  goTo = useNavigate();
  return (
    <>
      <button type="button">Menu</button>
      <main ref={mainRef} tabIndex={-1}>
        <Routes>
          <Route path="/" element={<p>Home</p>} />
          <Route path="/explore" element={<p>Explore</p>} />
          <Route path="/search" element={<input aria-label="Search" autoFocus />} />
        </Routes>
      </main>
    </>
  );
};

const open = (path) => act(async () => { goTo(path); });

describe("the focus when the page changes", () => {
  beforeEach(() => {
    render(<MemoryRouter><App /></MemoryRouter>);
    screen.getByRole("button", { name: "Menu" }).focus();
  });

  it("is left alone on the page first opened", () => {
    expect(screen.getByRole("button", { name: "Menu" })).toHaveFocus();
  });

  it("goes to the content of the new page", async () => {
    await open("/explore");
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("stays in the field that the new page puts it in", async () => {
    await open("/search");
    expect(screen.getByLabelText("Search")).toHaveFocus();
  });

  it("does not move when only the filters in the address change", async () => {
    await open("/?country=PT");
    expect(screen.getByRole("button", { name: "Menu" })).toHaveFocus();
  });
});
