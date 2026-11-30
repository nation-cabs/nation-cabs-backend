import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import authorize from "../middleware/roleMiddleware.js";
import {cancelCustomerBooking} from "../controllers/bookingController.js";

const router = express.Router();

router.get("/user-dashboard", authMiddleware,authorize("customer"), (req,res) => {
   res.json({
    message: "Welcome Customer"
   })

})

router.patch("/bookings/:id/cancel", authMiddleware, authorize("customer"), cancelCustomerBooking);
export default router;
