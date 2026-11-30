import Booking from '../model/Booking.js';
import Driver from '../model/Driver.js';
import Payment from "../model/Payment.js";

export const getAllBookings = async (req, res) => {
    try {

        const bookings = await Booking.getAllBookings();
        res.status(200).json({
            message: "Bookings retrieved successfully",
            bookings: bookings
        });

    }catch (error) {
        console.error("Error retrieving bookings:", error);
        res.status(500).json({
            message: "Failed to retrieve bookings",
            error: error.message
        });
        
        return res.status(500).json({ message: "Failed to retrieve bookings." });
    }
}

export const getBookingByCustomerId = async (req, res) => {

const { customerId } = req.params;

try{

    const bookings = await Booking.getBookingByCustomerId(customerId);

    if (!bookings || bookings.length === 0) {

        res.status(404).json({
            message:  "No bookings found for this customer"
        })
    }

    res.status(200).json({
        message: "Bookings retrieved successfully",
        bookings: bookings
    });

} catch (error) {
    console.error("Error retrieving booking:", error);

    res.status(500).json({
        message: "Failed to retrieve booking",
        error: error.message
    });
}

}



export const confirmBooking = async (req, res) => {
  try {
    const { id } = req.params;

    const booking = await Booking.getBookingById(id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    if (
      String(booking.booking_status).trim().toLowerCase() !==
      "payment completed"
    ) {
      return res.status(409).json({
        success: false,
        message: "Only bookings with Payment Completed status can be confirmed.",
      });
    }

    const updatedBooking = await Booking.confirmBooking(id);

    if (!updatedBooking) {
      return res.status(409).json({
        success: false,
        message: "The booking status changed. Please refresh and try again.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Booking confirmed successfully.",
      booking: updatedBooking,
    });
  } catch (error) {
    console.error("Error confirming booking:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to confirm booking.",
    });
  }
};


export const getApprovedDrivers = async (req, res) => {

    try{

        const drivers = await Driver.getApprovedDrivers();

        if(!drivers){
            return res.status(404).json({
                message: "No driver found"
            })
        }

       return  res.status(200).json({
        message: "Drivers retrieved sucessfully!",
        count: drivers.length,
        drivers,
       })
    } catch (error) {

        console.error("Error fetching approved drivers", error);

        return res.status(500).json({
            message: "Failed to retrieve approved drivers",
            error: error.message
        });
    }
}


export const assignDriverToBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const { driver_id } = req.body;

    if (!driver_id) {
      return res.status(400).json({
        success: false,
        message: "Please select a driver.",
      });
    }

    const booking = await Booking.getBookingById(id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    if (String(booking.booking_status).toLowerCase() !== "confirmed") {
      return res.status(409).json({
        success: false,
        message: "Drivers can only be assigned to confirmed bookings.",
      });
    }

    const approvedDrivers = await Driver.getApprovedDrivers();

    const isApprovedDriver = approvedDrivers.some(
      (driver) => driver.id === driver_id
    );

    if (!isApprovedDriver) {
      return res.status(400).json({
        success: false,
        message: "The selected driver is not an approved driver.",
      });
    }

    const updatedBooking = await Booking.assignDriver(id, driver_id);

    if (!updatedBooking) {
      return res.status(409).json({
        success: false,
        message: "The booking status changed or the assignment could not be completed.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Driver assigned successfully.",
      booking: updatedBooking,
    });
  } catch (error) {
    console.error("Error assigning driver:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to assign driver.",
    });
  }
};

// Get all successful payment records for the admin dashboard

export const getSuccessfulPayments = async (req, res) => {
    try {
        const payments = await Payment.getSuccessfulPayments();

        const summary = await Payment.getSuccessfulPaymentSummary();

        return res.status(200).json({
            success: true,
            summary,
            payments
        });

    } catch (error) {
        console.error("Fetch successful payments error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve successful payment records."
        });
    }
};

export const cancelBookingByAdmin = async (req, res) => {
    try {
        const { id } = req.params;

        const updatedBooking = await Booking.cancelBookingByAdmin(id);

        if (!updatedBooking) {
            return res.status(409).json({
                success: false,
                message:
                    "This booking cannot be cancelled. It may not exist or its current status may not allow cancellation."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Booking cancelled successfully by admin.",
            booking: updatedBooking
        });

    } catch (error) {
        console.error("Admin booking cancellation error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to cancel booking."
        });
    }
};
