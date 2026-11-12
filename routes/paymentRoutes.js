
import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import authorize from "../middleware/roleMiddleware.js";

import {
    createPayFastPayment,
    handlePayFastITN,getPaymentStatus
} from "../controllers/paymentController.js";

const router = express.Router();

// Create PayFast checkout request
router.post(
    "/create",
    authMiddleware,
    authorize("customer"),
    createPayFastPayment
);

router.post("/notify", handlePayFastITN);

router.get(
    "/status/:bookingId",
    authMiddleware,
    authorize("customer"),
    getPaymentStatus
);

export default router;
