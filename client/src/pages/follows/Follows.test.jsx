import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

let mockData;
const mockToggleFollow = jest.fn();
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: jest.fn() }));
jest.mock("../../hooks/useProfileData", () => ({ useProfileData: () => mockData }));
jest.mock("../../hooks/useFollow", () => ({
  useFollow: (id) => ({ isFollowing: id === "p1", isMyUser: id === "me", isLoadingFollow: false, toggleFollow: mockToggleFollow }),
}));

import Follows from "./Follows";

const person = (id) => ({ id, username: `user_${id}` });
const LoginPage = () => <p>login, back to {useLocation().state?.redirectTo}</p>;

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/profile/:id/followers" element={<Follows list="followers" />} />
      <Route path="/profile/:id/following" element={<Follows list="following" />} />
      <Route path="/login" element={<LoginPage />} />
    </Routes>
  </MemoryRouter>
);

beforeEach(() => {
  mockData = { user: { id: "u1", username: "jane" }, followers: [person("p1"), person("me")], following: [person("p2")], isAuthenticated: true };
});

it("goes from the followers to who they follow, each with how many", () => {
  renderAt("/profile/u1/followers");
  expect(screen.getByRole("link", { name: "profile.followers · 2" })).toBeInTheDocument();
  expect(screen.getByText("@user_p1")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("link", { name: "profile.following · 1" }));

  expect(screen.getByText("@user_p2")).toBeInTheDocument();
  expect(screen.queryByText("@user_p1")).not.toBeInTheDocument();
});

it("follows from the list, but not yourself", () => {
  renderAt("/profile/u1/followers");

  expect(screen.queryByRole("button", { name: /@user_me/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "profile.unfollow @user_p1" }));

  expect(mockToggleFollow).toHaveBeenCalledTimes(1);
});

it("leads to find people when the list is empty", () => {
  mockData = { ...mockData, followers: [] };

  renderAt("/profile/u1/followers");

  expect(screen.getByRole("link", { name: "home.findTravelers" })).toHaveAttribute("href", "/explore/people");
});

it("asks for an account first, and comes back here", () => {
  mockData = { isAuthenticated: false };

  renderAt("/profile/u1/following");

  expect(screen.getByText("login, back to /profile/u1/following")).toBeInTheDocument();
});
