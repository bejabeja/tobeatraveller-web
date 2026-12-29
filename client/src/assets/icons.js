import { IoAirplaneOutline, IoBulbOutline, IoFlashOutline, IoHomeOutline, IoTrainOutline } from "react-icons/io5";
import {
    LuBackpack, LuBookOpen, LuBuilding2, LuBus, LuCar, LuClipboardCheck, LuCoins, LuCompass, LuDroplet,
    LuEllipsis, LuFilePlus2, LuFlame, LuFlower2, LuFuel, LuHammer, LuHeart, LuLandmark, LuLeaf, LuListChecks, LuMap, LuMapPin, LuMoon,
    LuMountain, LuNotebookPen, LuPartyPopper, LuShoppingBag, LuShoppingCart, LuShowerHead, LuSnowflake, LuSparkles,
    LuSquareParking, LuTentTree, LuTicket, LuToilet, LuTrainFront, LuTrash2, LuTreePalm, LuTrees, LuUmbrella, LuUsers, LuUtensils,
    LuVolleyball, LuWashingMachine, LuWine, LuWrench,
} from "react-icons/lu";
import { PiVanBold } from "react-icons/pi";

// The caravan of the other set is not a van, and could not be made out in the menu.
export const VanIcon = PiVanBold;

export const categoryIcons = {
    //experience step types
    transport: IoTrainOutline,
    flight: IoAirplaneOutline,
    accommodation: IoHomeOutline,
    activity: IoFlashOutline,
    local_tip: IoBulbOutline,

    //placetypes
    nature: LuMountain,
    beach: LuUmbrella,
    city: LuBuilding2,
    park: LuTrees,
    monument: LuLandmark,
    camping: LuTentTree,
    island: LuTreePalm,
    skiResort: LuSnowflake,
    vineyard: LuWine,
    sport: LuVolleyball,
    other: LuEllipsis,

    //trip types
    adventure: LuCompass,
    relax: LuLeaf,
    culture: LuLandmark,
    romantic: LuHeart,
    family: LuUsers,
    backpacking: LuBackpack,
    wellness: LuFlower2,
    gastronomic: LuUtensils,
    party: LuPartyPopper,
    winterSports: LuSnowflake
};

export const getCategoryIcon = (category) => categoryIcons[category];

const vehicleTypeIcons = { camper_van: VanIcon, converted_van: LuHammer, motorhome: LuBus, car: LuCar };

export const getVehicleTypeIcon = (vehicleType) => vehicleTypeIcons[vehicleType];

const expenseIcons = {
    gas_bottle: LuFlame, water_fresh: LuDroplet, water_grey: LuShowerHead, water_black: LuToilet,
    trash: LuTrash2, fuel: LuFuel, groceries: LuShoppingCart, laundry: LuWashingMachine,
    parking: LuSquareParking, tolls: LuCoins, overnight_stay: LuMoon, maintenance: LuWrench,
    eating_out: LuUtensils, transport: LuTrainFront, activities: LuTicket, shopping: LuShoppingBag,
};

export const getExpenseIcon = (category) => expenseIcons[category] ?? LuMapPin;

const featureIcons = {
    aiItineraries: LuSparkles, vanLog: LuBookOpen, supplies: LuShoppingCart, packingChecklist: LuListChecks, lifeDiary: LuNotebookPen,
};

export const getFeatureIcon = (featureId) => featureIcons[featureId];

const packingTemplateIcons = {
    empty: LuFilePlus2, departure: LuClipboardCheck, weekend: LuTentTree, longTrip: LuMap, winter: LuSnowflake,
};

export const getPackingTemplateIcon = (templateId) => packingTemplateIcons[templateId];
