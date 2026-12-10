import { useSelector } from "react-redux";
import { selectAppConfigLoaded, selectBillingEnabled } from "@tobeatraveller/shared";
import { useHasLiveSubscription } from "../../hooks/useHasLiveSubscription";
import { selectIsAuthenticated } from "../../store/auth/authSelectors";
import BetaPlans from "./BetaPlans";
import Subscription from "./Subscription";

// Nothing is shown until the API has said whether billing is on, so that a person arriving from
// a checkout does not see the beta page for a moment. While billing is off, whoever still pays for
// a subscription gets the usual page, the one with the way to manage or cancel it.
const SubscriptionRoute = () => {
  const loaded = useSelector(selectAppConfigLoaded);
  const billingEnabled = useSelector(selectBillingEnabled);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const hasLiveSubscription = useHasLiveSubscription(loaded && !billingEnabled && isAuthenticated);

  if (!loaded) return null;
  if (billingEnabled) return <Subscription />;
  if (hasLiveSubscription === null) return null;
  return hasLiveSubscription ? <Subscription /> : <BetaPlans />;
};

export default SubscriptionRoute;
