
import express from "express";

import authMiddleware from "../middleware/authMiddleware.js";
import authorize from "../middleware/roleMiddleware.js";

import {
  getDriverProfile,
  getDriverTrips,
  acceptDriverTrip,
  updateDriverTripStatus,
  getDriverTripHistory
} from "../controllers/driverController.js";

const router = express.Router();

// All driver routes require authentication and the driver role.
router.use(authMiddleware);
router.use(authorize("driver"));

// Driver profile
router.get("/profile", getDriverProfile);

// Assigned trips
router.get("/trips", getDriverTrips);

// Accept an assigned booking
router.patch("/trips/:id/accept", acceptDriverTrip);

// Update trip status
router.patch("/trips/:id/status", updateDriverTripStatus);

// Trip history
router.get("/trip-history", getDriverTripHistory);

export default router;
