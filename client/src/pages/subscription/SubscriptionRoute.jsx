import { useSelector } from "react-redux";
import { selectAppConfigLoaded, selectBillingEnabled } from "@tobeatraveller/shared";
import BetaPlans from "./BetaPlans";
import Subscription from "./Subscription";

// Nothing is shown until the API has said whether billing is on, so that a person arriving from
// a checkout does not see the beta page for a moment. While billing is off everyone sees the beta,
// with nothing to pay or to manage: the page with prices offered a checkout that could only fail,
// and managing a subscription opened a portal that failed too.
const SubscriptionRoute = () => {
  const loaded = useSelector(selectAppConfigLoaded);
  const billingEnabled = useSelector(selectBillingEnabled);

  if (!loaded) return null;
  return billingEnabled ? <Subscription /> : <BetaPlans />;
};

export default SubscriptionRoute;
