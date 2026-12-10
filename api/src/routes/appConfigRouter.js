import { Router } from "express";
import { isBillingEnabled } from "../utils/entitlements.js";

// Public: signed-out visitors need to know whether to show plans and prices.
export const createAppConfigRouter = () => {
    const router = Router();

    router.get('/', (req, res) => {
        res.status(200).json({ billingEnabled: isBillingEnabled() });
    });

    return router;
};
