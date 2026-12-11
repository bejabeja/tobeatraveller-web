import { render, screen } from "@testing-library/react";

let mockState;

jest.mock("react-redux", () => ({
  useSelector: (selector) => selector(mockState),
}));
jest.mock("./Subscription", () => ({ __esModule: true, default: () => <div>subscription page</div> }));
jest.mock("./BetaPlans", () => ({ __esModule: true, default: () => <div>beta plans page</div> }));

import SubscriptionRoute from "./SubscriptionRoute";

const stateWith = ({ loaded, billingEnabled }) => ({ appConfig: { loaded, billingEnabled } });

describe("SubscriptionRoute", () => {
  it("shows nothing until the API has said whether billing is on", () => {
    mockState = stateWith({ loaded: false, billingEnabled: false });

    const { container } = render(<SubscriptionRoute />);

    expect(container).toBeEmptyDOMElement();
  });

  // Regression: with billing off, a signed-in person got the page with prices, whose "Subscribe"
  // could only fail.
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
});
