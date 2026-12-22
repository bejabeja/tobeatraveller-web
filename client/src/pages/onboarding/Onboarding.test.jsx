import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";

const mockDispatch = jest.fn();

jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch, useSelector: (selector) => selector() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, vars) => (vars ? `${key}:${vars.count}` : key) }) }));
jest.mock("@tobeatraveller/shared", () => ({
  followUser: jest.fn(),
  unfollowUser: jest.fn(),
  getSuggestedUsers: jest.fn(),
  setUserInfo: (id) => ({ type: "setUserInfo", id }),
  selectAuthUser: () => ({ id: "u1" }),
  generateAvatar: (username) => `avatar:${username}`,
}));
jest.mock("../../utils/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("../../components/navbar/LanguageSwitcher", () => () => null);
jest.mock("../../utils/analyticsEvents", () => ({
  ANALYTICS_EVENTS: {
    ONBOARDING_START_STEP_CLICKED: "onboarding_start_step_clicked",
    USER_FOLLOWED: "user_followed",
  },
}));

import { followUser, getSuggestedUsers } from "@tobeatraveller/shared";
import { trackEvent } from "../../utils/analytics";
import Onboarding from "./Onboarding";

const ANA = { id: "u2", username: "ana", totalItineraries: 1 };

const VanLogProbe = () => <p>{useLocation().state?.quickAdd ? "van log opens the form" : "van log"}</p>;

const renderOnboarding = () => render(
  <MemoryRouter initialEntries={["/welcome"]}>
    <Routes>
      <Route path="/welcome" element={<Onboarding />} />
      <Route path="/" element={<p>the app</p>} />
      <Route path="/van-log" element={<VanLogProbe />} />
    </Routes>
  </MemoryRouter>,
);

describe("Onboarding: the first steps", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getSuggestedUsers.mockResolvedValue([]);
  });

  // The app is for van life: nobody is asked how they travel any more.
  it("starts everyone with their expenses, their supplies and the list before driving off, without asking how they travel", async () => {
    renderOnboarding();

    expect(await screen.findByRole("link", { name: /onboarding.startExpense/ })).toHaveAttribute("href", "/van-log");
    expect(screen.getByRole("link", { name: /onboarding.startSupplies/ })).toHaveAttribute("href", "/supplies");
    expect(screen.getByRole("link", { name: /onboarding.startChecklist/ })).toHaveAttribute("href", "/packing-checklist");
    expect(screen.queryByText("travelStyle.question")).not.toBeInTheDocument();
    expect(screen.getByText("onboarding.subtitleStart")).toBeInTheDocument();
  });

  // Regression: the first steps were only the daily tools, not the routes the app is about.
  it("offers to plan the first route, by hand, which needs no Premium", async () => {
    renderOnboarding();

    expect(await screen.findByRole("link", { name: /onboarding.startTrip/ })).toHaveAttribute("href", "/create-itinerary");
  });

  // Regression: "record your first expense" landed on an empty list and the person had to press add again.
  it("sends the first expense step to Expenses with the form already open", async () => {
    renderOnboarding();

    fireEvent.click(await screen.findByRole("link", { name: /onboarding.startExpense/ }));

    expect(await screen.findByText("van log opens the form")).toBeInTheDocument();
  });

  // Regression-in-waiting: the pressed button disappeared with its step and the focus was lost.
  it("puts the focus on the heading of the first steps, so keyboard and screen reader users know where they are", async () => {
    renderOnboarding();

    expect(await screen.findByText("onboarding.startTitle")).toHaveFocus();
  });

  it("counts which first step they chose and refreshes the profile", async () => {
    renderOnboarding();

    fireEvent.click(await screen.findByRole("link", { name: /onboarding.startSupplies/ }));

    expect(trackEvent).toHaveBeenCalledWith("onboarding_start_step_clicked", { step: "startSupplies" });
    expect(mockDispatch).toHaveBeenCalledWith({ type: "setUserInfo", id: "u1" });
  });
});

describe("Onboarding: after the first steps", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const reachFirstSteps = async () => {
    renderOnboarding();
    await screen.findByRole("link", { name: /onboarding.startExpense/ });
  };

  it("moves the focus to the progress of the last step, once it is shown", async () => {
    getSuggestedUsers.mockResolvedValue([ANA]);
    await reachFirstSteps();
    await waitFor(() => expect(screen.getByRole("button", { name: "onboarding.skip" })).toBeEnabled());

    fireEvent.click(screen.getByRole("button", { name: "onboarding.skip" }));

    expect(await screen.findByText("onboarding.followPrompt")).toHaveFocus();
  });

  it("goes into the app when there is nobody to follow", async () => {
    getSuggestedUsers.mockResolvedValue([]);
    await reachFirstSteps();
    await waitFor(() => expect(screen.getByRole("button", { name: "onboarding.skip" })).toBeEnabled());

    fireEvent.click(screen.getByRole("button", { name: "onboarding.skip" }));

    expect(await screen.findByText("the app")).toBeInTheDocument();
  });

  it("offers to follow someone when there is, as the last step", async () => {
    getSuggestedUsers.mockResolvedValue([ANA]);
    await reachFirstSteps();
    await waitFor(() => expect(screen.getByRole("button", { name: "onboarding.skip" })).toBeEnabled());

    fireEvent.click(screen.getByRole("button", { name: "onboarding.skip" }));

    expect(await screen.findByText("onboarding.followPrompt")).toBeInTheDocument();
    expect(screen.getByText("@ana")).toBeInTheDocument();
  });

  it("follows everyone suggested in one tap", async () => {
    const LUIS = { id: "u3", username: "luis", totalItineraries: 2 };
    getSuggestedUsers.mockResolvedValue([ANA, LUIS]);
    followUser.mockResolvedValue({});
    await reachFirstSteps();
    await waitFor(() => expect(screen.getByRole("button", { name: "onboarding.skip" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "onboarding.skip" }));

    fireEvent.click(await screen.findByRole("button", { name: "onboarding.followAll" }));

    await waitFor(() => expect(followUser).toHaveBeenCalledTimes(2));
    expect(followUser.mock.calls.map(([id]) => id)).toEqual(["u2", "u3"]);
    expect(screen.queryByRole("button", { name: "onboarding.followAll" })).not.toBeInTheDocument();
  });

  // Regression: the button went away under the focus, and a keyboard or screen reader was left at the top of the page.
  it("keeps the focus on the step after following everyone", async () => {
    getSuggestedUsers.mockResolvedValue([ANA, { id: "u3", username: "luis", totalItineraries: 2 }]);
    followUser.mockResolvedValue({});
    await reachFirstSteps();
    await waitFor(() => expect(screen.getByRole("button", { name: "onboarding.skip" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "onboarding.skip" }));

    const followAllButton = await screen.findByRole("button", { name: "onboarding.followAll" });
    followAllButton.focus();
    fireEvent.click(followAllButton);

    await waitFor(() => expect(screen.queryByRole("button", { name: "onboarding.followAll" })).not.toBeInTheDocument());
    expect(document.activeElement).toHaveClass("onboarding__progress-label");
  });

  // Regression: it asked to follow at least one traveller before it let anyone continue.
  it("lets them continue without following anyone", async () => {
    getSuggestedUsers.mockResolvedValue([ANA]);
    await reachFirstSteps();
    await waitFor(() => expect(screen.getByRole("button", { name: "onboarding.skip" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "onboarding.skip" }));

    const cont = await screen.findByRole("button", { name: "onboarding.continue" });
    expect(cont).toBeEnabled();
    fireEvent.click(cont);

    expect(await screen.findByText("the app")).toBeInTheDocument();
  });

  // Regression: three dots to fill and "All set" at the third read as three people they had to follow.
  it("only says how many they follow, with no target to reach", async () => {
    const people = ["ana", "bea", "carla"].map((username, i) => ({ id: `u${i + 2}`, username, totalItineraries: 1 }));
    getSuggestedUsers.mockResolvedValue(people);
    await reachFirstSteps();
    await waitFor(() => expect(screen.getByRole("button", { name: "onboarding.skip" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "onboarding.skip" }));

    (await screen.findAllByRole("button", { name: "onboarding.follow" })).forEach((button) => fireEvent.click(button));

    expect(await screen.findByText("onboarding.followedCount:3")).toBeInTheDocument();
    expect(screen.queryByText("onboarding.readyToGo")).not.toBeInTheDocument();
  });

  it("waits for the suggestions before deciding whether there is anyone to follow", async () => {
    getSuggestedUsers.mockReturnValue(new Promise(() => {}));
    await reachFirstSteps();

    expect(screen.getByRole("button", { name: "onboarding.skip" })).toBeDisabled();
  });

  // Regression: a failed request left the page loading forever.
  it("goes on when the suggestions cannot be fetched", async () => {
    getSuggestedUsers.mockRejectedValue(new Error("Network error"));
    await reachFirstSteps();
    await waitFor(() => expect(screen.getByRole("button", { name: "onboarding.skip" })).toBeEnabled());

    fireEvent.click(screen.getByRole("button", { name: "onboarding.skip" }));

    expect(await screen.findByText("the app")).toBeInTheDocument();
  });
});

// Regression: going back from the first step they chose brought the welcome page back.
it("leaves no welcome page behind to go back to", async () => {
  getSuggestedUsers.mockResolvedValue([]);
  const FirstStep = () => { const navigate = useNavigate(); return <button type="button" onClick={() => navigate(-1)}>back</button>; };
  render(
    <MemoryRouter initialEntries={["/explore", "/welcome"]} initialIndex={1}>
      <Routes>
        <Route path="/explore" element={<p>explore page</p>} />
        <Route path="/welcome" element={<Onboarding />} />
        <Route path="/create-itinerary" element={<FirstStep />} />
      </Routes>
    </MemoryRouter>
  );
  fireEvent.click(await screen.findByRole("link", { name: /onboarding.startTrip/ }));
  fireEvent.click(screen.getByRole("button", { name: "back" }));

  expect(screen.getByText("explore page")).toBeInTheDocument();
});

// Regression: after signing up from a trip, back from that trip opened the same trip again.
it("goes back to the page they signed up from, leaving no second copy of it", async () => {
  getSuggestedUsers.mockResolvedValue([]);
  const Trip = () => { const navigate = useNavigate(); return <button type="button" onClick={() => navigate(-1)}>back from the trip</button>; };
  render(
    <MemoryRouter initialEntries={["/explore", "/itinerary/abc", { pathname: "/welcome", state: { redirectTo: "/itinerary/abc", pagesBack: 1 } }]} initialIndex={2}>
      <Routes>
        <Route path="/explore" element={<p>explore page</p>} />
        <Route path="/welcome" element={<Onboarding />} />
        <Route path="/itinerary/abc" element={<Trip />} />
      </Routes>
    </MemoryRouter>
  );
  // They signed up to see that trip: they carry on with it, not skip something.
  await waitFor(() => expect(screen.getByRole("button", { name: "onboarding.continue" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "onboarding.continue" }));
  fireEvent.click(await screen.findByRole("button", { name: "back from the trip" }));

  expect(screen.getByText("explore page")).toBeInTheDocument();
});
