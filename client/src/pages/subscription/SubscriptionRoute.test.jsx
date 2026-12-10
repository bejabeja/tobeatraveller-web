import { render, screen } from "@testing-library/react";

let mockState;
let mockHasLiveSubscription;

jest.mock("react-redux", () => ({
  useSelector: (selector) => selector(mockState),
}));
jest.mock("./Subscription", () => ({ __esModule: true, default: () => <div>subscription page</div> }));
jest.mock("./BetaPlans", () => ({ __esModule: true, default: () => <div>beta plans page</div> }));
jest.mock("../../store/auth/authSelectors", () => ({ selectIsAuthenticated: (state) => state.isAuthenticated }));
jest.mock("../../hooks/useHasLiveSubscription", () => ({
  useHasLiveSubscription: jest.fn((shouldCheck) => (shouldCheck ? mockHasLiveSubscription : false)),
}));

import { useHasLiveSubscription } from "../../hooks/useHasLiveSubscription";
import SubscriptionRoute from "./SubscriptionRoute";

const stateWith = ({ loaded, billingEnabled, isAuthenticated = true }) => ({ appConfig: { loaded, billingEnabled }, isAuthenticated });

describe("SubscriptionRoute", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHasLiveSubscription = false;
  });

  it("shows nothing until the API has said whether billing is on", () => {
    mockState = stateWith({ loaded: false, billingEnabled: false });

    const { container } = render(<SubscriptionRoute />);

    expect(container).toBeEmptyDOMElement();
  });

  it("shows the beta plans while billing is off", () => {
    mockState = stateWith({ loaded: true, billingEnabled: false });

    render(<SubscriptionRoute />);

    expect(screen.getByText("beta plans page")).toBeInTheDocument();
    expect(screen.queryByText("subscription page")).not.toBeInTheDocument();
  });

  it("shows the subscription page once billing is on", () => {
    mockState = stateWith({ loaded: true, billingEnabled: true });

    render(<SubscriptionRoute />);

    expect(screen.getByText("subscription page")).toBeInTheDocument();
    expect(screen.queryByText("beta plans page")).not.toBeInTheDocument();
  });

  // Regression: with billing off everyone got the beta page, which has no way to manage or cancel
  // a subscription someone is still paying for.
  it("shows the subscription page, with its way to manage it, to someone still paying while billing is off", () => {
    mockState = stateWith({ loaded: true, billingEnabled: false });
    mockHasLiveSubscription = true;

    render(<SubscriptionRoute />);

    expect(screen.getByText("subscription page")).toBeInTheDocument();
    expect(screen.queryByText("beta plans page")).not.toBeInTheDocument();
  });

  it("shows nothing while it checks whether a signed-in person still pays", () => {
    mockState = stateWith({ loaded: true, billingEnabled: false });
    mockHasLiveSubscription = null;

    const { container } = render(<SubscriptionRoute />);

    expect(container).toBeEmptyDOMElement();
  });

  it("shows the beta plans to someone signed out, without asking for a subscription", () => {
    mockState = stateWith({ loaded: true, billingEnabled: false, isAuthenticated: false });

    render(<SubscriptionRoute />);

    expect(screen.getByText("beta plans page")).toBeInTheDocument();
    expect(useHasLiveSubscription).toHaveBeenLastCalledWith(false);
  });
});
