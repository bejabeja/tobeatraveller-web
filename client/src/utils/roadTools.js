import { LuDollarSign, LuListChecks, LuNotebookText, LuShoppingBasket } from "react-icons/lu";
import { VanIcon } from "../assets/icons";

export const TOOLS_PATH = "/tools";

// The tools of the road: the four the subscription page sells (see PREMIUM_FEATURES in
// @tobeatraveller/shared), free up to a limit so none carries a "Premium" badge, and the van.
// The short names are for the narrow bar of a tablet, under each icon.
export const ROAD_TOOLS = [
  { to: "/van-log", Icon: LuDollarSign, labelKey: "nav.vanLog", shortLabelKey: "nav.vanLog" },
  { to: "/supplies", Icon: LuShoppingBasket, labelKey: "nav.supplies", shortLabelKey: "nav.supplies" },
  { to: "/packing-checklist", Icon: LuListChecks, labelKey: "nav.packingChecklist", shortLabelKey: "nav.packingChecklistShort" },
  { to: "/life-diary", Icon: LuNotebookText, labelKey: "nav.lifeDiary", shortLabelKey: "nav.lifeDiaryShort" },
  { to: "/vehicle", Icon: VanIcon, labelKey: "nav.vehicle", shortLabelKey: "nav.vehicle" },
];
