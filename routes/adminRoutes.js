import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import authorize from "../middleware/roleMiddleware.js";
import { getAllBookings , getBookingByCustomerId, confirmBooking, getApprovedDrivers, assignDriverToBooking, getSuccessfulPayments,  cancelBookingByAdmin } from "../controllers/adminController.js";

const router = express.Router();

router.get("/dashboard", authMiddleware,authorize("admin"), (req,res) => {
   res.json({
    message: "Welcome Admin"
   })
})

//====Booking routes=======//
router.get("/bookings", authMiddleware, authorize("admin"), getAllBookings);

router.get("/bookings/:customerId", authMiddleware, authorize("admin"), getBookingByCustomerId);

router.patch( "/bookings/:id/confirm",authMiddleware,authorize("admin"), confirmBooking);

//====Driver routes=======//

router.get("/drivers/approved", authMiddleware, authorize("admin"), getApprovedDrivers);

router.patch("/bookings/:id/assign-driver", authMiddleware, authorize("admin"), assignDriverToBooking);

router.get("/payments", authMiddleware, authorize("admin"), getSuccessfulPayments);

router.patch("/bookings/:id/cancel", authMiddleware, authorize("admin"), cancelBookingByAdmin);
export default router;
