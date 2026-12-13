import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ItineraryCard from "./ItineraryCard";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("../../../hooks/useLike", () => ({ useLike: (_id, likesCount) => ({ isLiked: false, likesCount, toggleLike: jest.fn() }) }));
jest.mock("../../../hooks/useScrollReveal", () => ({ useScrollReveal: () => null }));

const TRIP = { id: "t1", title: "Algarve", location: { name: "Portugal" }, tripTotalDays: 4, likesCount: 0, commentsCount: 0 };

const renderCard = (itinerary) => render(<MemoryRouter><ItineraryCard itinerary={itinerary} user={{ username: "ana" }} /></MemoryRouter>);

describe("ItineraryCard photo", () => {
  // Regression: without a photo the card showed a broken image, described in English.
  it("shows the brand placeholder when the trip has no photo", () => {
    const { container } = renderCard({ ...TRIP, photoUrl: null });

    expect(container.querySelector(".itinerary-card__image-placeholder")).toBeInTheDocument();
    expect(container.querySelector(".itinerary-card__image")).not.toBeInTheDocument();
  });

  it("shows the photo, without English text for it, when there is one", () => {
    const { container } = renderCard({ ...TRIP, photoUrl: "https://example.com/a.jpg" });

    expect(container.querySelector(".itinerary-card__image")).toHaveAttribute("alt", "");
  });
});

describe("ItineraryCard kind of vehicle", () => {
  it("marks the vehicle the trip was slept in, so it is told apart in the list", () => {
    renderCard({ ...TRIP, vehicleType: "car" });

    expect(screen.getByTitle("vehicle.types.car")).toHaveTextContent("🚗");
  });

  it("marks nothing on a trip that was not", () => {
    renderCard({ ...TRIP, vehicleType: null });

    expect(screen.queryByTitle(/vehicle.types/)).not.toBeInTheDocument();
  });
});

// Regression-in-waiting: the heart and the speech bubble were announced as just a number.
describe("ItineraryCard actions", () => {
  it("says what the heart and the comments count are for", () => {
    renderCard({ ...TRIP, commentsCount: 3 });

    expect(screen.getByRole("button", { name: "itinerary.like" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("link", { name: "comments.title: 3" })).toBeInTheDocument();
  });
});

describe("ItineraryCard likes and comments", () => {
  // Regression: a new catalogue showed "0" and "0" on every card, which made it look empty.
  it("shows no number while a trip has no likes or comments", () => {
    const { container } = renderCard({ ...TRIP, likesCount: 0, commentsCount: 0 });

    expect(container.querySelector(".itinerary-card__actions")).not.toHaveTextContent("0");
    expect(screen.getByRole("button", { name: "itinerary.like" })).toBeInTheDocument();
  });

  it("shows how many once there are some", () => {
    const { container } = renderCard({ ...TRIP, likesCount: 3, commentsCount: 2 });

    expect(container.querySelector(".itinerary-card__actions")).toHaveTextContent("3");
    expect(container.querySelector(".itinerary-card__actions")).toHaveTextContent("2");
  });
});
