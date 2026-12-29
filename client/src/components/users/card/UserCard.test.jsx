import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { goToReturnPage } from "../../../utils/returnTo";
import UserCard from "./UserCard";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

const PERSON = { id: "user-2", username: "ana", location: "Lisboa", bio: "Furgo y surf", totalItineraries: 4, avatarUrl: null, lastItinerary: null };

const renderCard = (props = {}) =>
  render(<MemoryRouter><UserCard {...PERSON} isAuthenticated isFollowing={false} onFollowToggle={jest.fn()} {...props} /></MemoryRouter>);

describe("UserCard", () => {
  it("opens the person's profile from their card", () => {
    renderCard();

    expect(screen.getByRole("link", { name: /@ana/ })).toHaveAttribute("href", "/friend-profile/user-2");
  });

  // Regression: on a phone the official accounts all read "@tobeatraveller_…", with nothing to tell them apart.
  it("lets a long name go on in a second line after its underscore", () => {
    renderCard({ username: "tobeatraveller_montanas" });

    const name = screen.getByText("@tobeatraveller_montanas");
    expect(name.querySelector("wbr").previousSibling).toHaveTextContent("_");
  });

  it("follows the person from a button of its own", () => {
    const onFollowToggle = jest.fn();
    renderCard({ onFollowToggle });

    fireEvent.click(screen.getByRole("button", { name: "community.follow" }));

    expect(onFollowToggle).toHaveBeenCalledWith("user-2", false);
  });

  it("says when they are already followed", () => {
    renderCard({ isFollowing: true });

    expect(screen.getByRole("button", { name: "community.following" })).toHaveAttribute("aria-pressed", "true");
  });

  it("offers no follow button on your own card", () => {
    renderCard({ isMe: true });

    expect(screen.queryByRole("button", { name: "community.follow" })).not.toBeInTheDocument();
  });

  // Regression: a signed-out visitor was sent to log in to see a profile, while the Terms
  // (section 2) say guests can see them. Following still needs an account.
  it("opens the profile to a signed-out visitor, and asks them to log in only to follow", () => {
    renderCard({ isAuthenticated: false });

    expect(screen.getByRole("link", { name: /@ana/ })).toHaveAttribute("href", "/friend-profile/user-2");
    expect(screen.getByRole("link", { name: "community.follow" })).toHaveAttribute("href", "/login");
  });

  // Regression: the photo's description was written in English inside the card.
  it("describes no photo in a fixed language", () => {
    renderCard({ lastItinerary: { title: "Algarve", photoUrl: "https://res.cloudinary.com/x/image/upload/a.jpg" } });

    expect(screen.queryByAltText(/Cover photo|trip/)).not.toBeInTheDocument();
  });

  describe("for a visitor", () => {
    const SignIn = () => {
      const { state } = useLocation();
      const navigate = useNavigate();
      return (
        <>
          <p>sign in, back to {state?.redirectTo}</p>
          <button type="button" onClick={() => goToReturnPage(navigate, state)}>signed in</button>
        </>
      );
    };
    const renderVisitorCard = () => render(
      <MemoryRouter initialEntries={["/community"]}>
        <Routes>
          <Route path="/community" element={<UserCard {...PERSON} isAuthenticated={false} isFollowing={false} onFollowToggle={jest.fn()} />} />
          <Route path="/login" element={<SignIn />} />
          <Route path="/friend-profile/user-2" element={<p>ana's profile</p>} />
        </Routes>
      </MemoryRouter>,
    );

    // Regression-in-waiting: both sent them to sign in and then to the home page, losing what they had picked.
    it("brings them back to the list after signing in to follow", () => {
      renderVisitorCard();

      fireEvent.click(screen.getByRole("link", { name: "community.follow" }));

      expect(screen.getByText("sign in, back to /community")).toBeInTheDocument();
    });

    it("opens the person's profile from their card without signing in", () => {
      renderVisitorCard();

      fireEvent.click(screen.getByRole("link", { name: /@ana/ }));

      expect(screen.getByText("ana's profile")).toBeInTheDocument();
    });
  });
});
