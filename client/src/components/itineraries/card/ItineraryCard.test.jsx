import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ItineraryCard from "./ItineraryCard";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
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

describe("ItineraryCard place", () => {
  it("says the country in the reader's language", () => {
    renderCard({ ...TRIP, location: { name: "Asturias", countryCode: "ES" } });

    expect(screen.getByText("Asturias, España")).toBeInTheDocument();
  });

  it("does not repeat the country when the place is the country", () => {
    renderCard({ ...TRIP, location: { name: "Portugal", countryCode: "PT" } });

    expect(screen.getByText("Portugal")).toBeInTheDocument();
  });
});

// Regression-in-waiting: the heart was announced as just a number.
describe("ItineraryCard likes and comments", () => {
  it("says what the heart is for", () => {
    renderCard(TRIP);

    expect(screen.getByRole("button", { name: "itinerary.like" })).toHaveAttribute("aria-pressed", "false");
  });

  // Regression: a new catalogue showed "0" and "0" on every card, which made it look empty.
  it("shows no number while a trip has no likes or comments", () => {
    const { container } = renderCard(TRIP);

    expect(container).not.toHaveTextContent("0");
    expect(screen.queryByRole("img", { name: "comments.title" })).not.toBeInTheDocument();
  });

  it("shows how many once there are some", () => {
    renderCard({ ...TRIP, likesCount: 3, commentsCount: 2 });

    expect(screen.getByRole("button", { name: "itinerary.like" })).toHaveTextContent("3");
    expect(screen.getByRole("img", { name: "comments.title" }).parentElement).toHaveTextContent("2");
  });
});
