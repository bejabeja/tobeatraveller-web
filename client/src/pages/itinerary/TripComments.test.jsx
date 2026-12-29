import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("react-redux", () => ({ useSelector: () => true }));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: jest.fn() }));
jest.mock("../../services/itinerary", () => ({ getItineraryById: jest.fn() }));
jest.mock("../../components/itineraries/comments/Comments", () => ({ __esModule: true, default: ({ header }) => header(2) }));
jest.mock("../error/NotFound", () => ({ __esModule: true, default: ({ message }) => <p>{message}</p> }));

import { getItineraryById } from "../../services/itinerary";
import TripComments from "./TripComments";

const renderPage = () => render(
  <MemoryRouter initialEntries={["/itinerary/t1/comments"]}>
    <Routes>
      <Route path="/itinerary/:id/comments" element={<TripComments />} />
      <Route path="/itinerary/:id" element={<p>the trip</p>} />
    </Routes>
  </MemoryRouter>
);

it("says how many there are and of which trip, and goes back to it", async () => {
  getItineraryById.mockResolvedValue({ id: "t1", title: "Asturias", userId: "u1" });
  renderPage();

  expect(await screen.findByRole("heading", { name: "comments.title · 2" })).toBeInTheDocument();
  expect(screen.getByText("Asturias")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "common.back" }));

  expect(screen.getByText("the trip")).toBeInTheDocument();
});

it("tells a trip that is private or gone from one that did not load", async () => {
  getItineraryById.mockRejectedValue(Object.assign(new Error("gone"), { status: 404 }));
  renderPage();

  expect(await screen.findByText("errors.itineraryNotFoundOrPrivate")).toBeInTheDocument();
});
