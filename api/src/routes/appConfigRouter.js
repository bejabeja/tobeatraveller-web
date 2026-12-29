import { Router } from "express";
import config from "../config/config.js";
import { isBillingEnabled } from "../utils/entitlements.js";

// Public: signed-out visitors need to know whether to show plans and prices. The push key is the
// public half, which each browser needs to accept our pushes; null while they are not set up.
export const createAppConfigRouter = () => {
    const router = Router();

    router.get('/', (req, res) => {
        res.status(200).json({
            billingEnabled: isBillingEnabled(),
            webPushPublicKey: config.webPushPublicKey ?? null,
        });
    });

    return router;
};
