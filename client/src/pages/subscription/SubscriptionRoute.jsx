import { useSelector } from "react-redux";
import { selectAppConfigLoaded, selectBillingEnabled } from "@tobeatraveller/shared";
import { useHasLiveSubscription } from "../../hooks/useHasLiveSubscription";
import { selectIsAuthenticated } from "../../store/auth/authSelectors";
import BetaPlans from "./BetaPlans";
import Subscription from "./Subscription";

// Nothing is shown until the API has said whether billing is on, so that a person arriving from
// a checkout does not see the beta page for a moment. While billing is off everyone sees the beta:
// the page with prices offered a checkout that could only fail. Whoever still pays for a
// subscription finds the way to manage or cancel it there.
const SubscriptionRoute = () => {
  const loaded = useSelector(selectAppConfigLoaded);
  const billingEnabled = useSelector(selectBillingEnabled);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const hasLiveSubscription = useHasLiveSubscription(loaded && !billingEnabled && isAuthenticated);

  if (!loaded) return null;
  if (billingEnabled) return <Subscription />;
  if (hasLiveSubscription === null) return null;
  return <BetaPlans canManageSubscription={hasLiveSubscription} />;
};

export default SubscriptionRoute;
