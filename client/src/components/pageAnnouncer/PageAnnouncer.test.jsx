import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

import PageAnnouncer from "./PageAnnouncer";

let goTo;
const Navigation = () => {
  goTo = useNavigate();
  return null;
};

const settle = () => act(async () => { await jest.advanceTimersByTimeAsync(1000); });
const open = (path, title) => act(async () => {
  goTo(path);
  document.title = title;
});

describe("the name of the page for screen readers", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    document.title = "Home";
    render(<MemoryRouter><Navigation /><PageAnnouncer /></MemoryRouter>);
  });
  afterEach(() => jest.useRealTimers());

  it("is not said for the page first opened, which the browser reads itself", async () => {
    await settle();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("is said when the page changes", async () => {
    await open("/tools", "Tools");
    await settle();
    expect(screen.getByRole("status")).toHaveTextContent("Tools");
  });

  it("is said once a trip has loaded, whose name was not known before", async () => {
    await open("/itinerary/1", "pageMeta.title");
    await settle();
    await act(async () => { document.title = "Algarve"; });
    await settle();
    expect(screen.getByRole("status")).toHaveTextContent("Algarve");
  });

  // Regression: a trip slow to load was announced as the home page, whose title is kept until then.
  it("is not that of the home page while a trip loads", async () => {
    await open("/itinerary/1", "pageMeta.title");
    await settle();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("is said on the home page", async () => {
    await open("/tools", "Tools");
    await settle();
    await open("/", "pageMeta.title");
    await settle();
    expect(screen.getByRole("status")).toHaveTextContent("pageMeta.title");
  });

  // Regression: with the same text as before, nothing changed for the screen reader to say.
  it("is said again when the next page has the same one", async () => {
    await open("/itinerary/1", "Algarve");
    await settle();
    await open("/itinerary/2", "Algarve");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await settle();
    expect(screen.getByRole("status")).toHaveTextContent("Algarve");
  });
});
