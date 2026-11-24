
import Driver from "../model/Driver.js";
import Booking from "../model/Booking.js";

// Helper: retrieve the approved driver associated with the logged-in user.
const getAuthenticatedDriver = async (userId) => {
  return await Driver.getDriverByUserId(userId);
};

// GET /api/driver/profile
export const getDriverProfile = async (req, res) => {
  try {
    const driver = await getAuthenticatedDriver(req.user.id);

    if (!driver) {
      return res.status(404).json({
        success: false,
        message: "Approved driver profile not found."
      });
    }

    return res.status(200).json({
      success: true,
      driver
    });
  } catch (error) {
    console.error("Get driver profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve driver profile."
    });
  }
};

// GET /api/driver/trips
export const getDriverTrips = async (req, res) => {
  try {
    const driver = await getAuthenticatedDriver(req.user.id);

    if (!driver) {
      return res.status(403).json({
        success: false,
        message: "You do not have an approved driver profile."
      });
    }

    const trips = await Booking.getDriverActiveTrips(req.user.id);

    return res.status(200).json({
      success: true,
      count: trips.length,
      trips
    });
  } catch (error) {
    console.error("Get driver trips error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve assigned trips."
    });
  }
};

// PATCH /api/driver/trips/:id/accept
export const acceptDriverTrip = async (req, res) => {
  try {
    const driver = await getAuthenticatedDriver(req.user.id);

    if (!driver) {
      return res.status(403).json({
        success: false,
        message: "You do not have an approved driver profile."
      });
    }

    const { id } = req.params;

    const booking = await Booking.acceptDriverBooking(
      id,
      req.user.id
    );

    if (!booking) {
      return res.status(409).json({
        success: false,
        message: "This booking is not assigned to you, or it has already been accepted."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Booking accepted successfully.",
      booking
    });
  } catch (error) {
    console.error("Accept driver trip error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to accept booking."
    });
  }
};

// PATCH /api/driver/trips/:id/status
export const updateDriverTripStatus = async (req, res) => {
  try {
    const driver = await getAuthenticatedDriver(req.user.id);

    if (!driver) {
      return res.status(403).json({
        success: false,
        message: "You do not have an approved driver profile."
      });
    }

    const { id } = req.params;
    const { booking_status } = req.body;

    const allowedStatuses = ["In Progress", "Completed"];

    if (!allowedStatuses.includes(booking_status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status. Choose In Progress or Completed."
      });
    }

    const booking = await Booking.updateDriverTripStatus(
      id,
      req.user.id,
      booking_status
    );

    if (!booking) {
      return res.status(409).json({
        success: false,
        message: "The booking was not found, is not assigned to you, or its current status does not allow this update."
      });
    }

    return res.status(200).json({
      success: true,
      message: `Trip status updated to ${booking_status}.`,
      booking
    });
  } catch (error) {
    console.error("Update driver trip status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update trip status."
    });
  }
};

// GET /api/driver/trip-history
export const getDriverTripHistory = async (req, res) => {
  try {
    const driver = await getAuthenticatedDriver(req.user.id);

    if (!driver) {
      return res.status(403).json({
        success: false,
        message: "You do not have an approved driver profile."
      });
    }

    const trips = await Booking.getDriverTripHistory(req.user.id);

    return res.status(200).json({
      success: true,
      count: trips.length,
      trips
    });
  } catch (error) {
    console.error("Get driver trip history error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve trip history."
    });
  }
};
