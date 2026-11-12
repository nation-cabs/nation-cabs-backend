
import Booking from "../model/Booking.js";
import { getDrivingDistance } from "../services/openRouteService.js";
import calculateFare from "../services/fareCalculator.js";


export const createBooking = async (req, res) => {
    try {
        const {
            pickup_location,
            dropoff_location,
            pickup_datetime,
            passengers,
            vehicle_type,
            special_instructions
        } = req.body;

        // Validate required booking information
        if (
            !pickup_location ||
            !dropoff_location ||
            !pickup_datetime ||
            !vehicle_type
        ) {
            return res.status(400).json({
                message: "Please provide all required booking details."
            });
        }

        // Customer ID comes from the authenticated user.
        const customer_id = req.user.id;

        // Step 1: Calculate actual driving distance using ORS.
        const distance_km = await getDrivingDistance(
            pickup_location,
            dropoff_location
        );

        // Step 2: Calculate fare using the server-side pricing rules.
        const fare = calculateFare(vehicle_type, distance_km);

        // Step 3: Save booking and fare information.
        const booking = await Booking.createBooking({
            customer_id,
            pickup_location,
            dropoff_location,
            pickup_datetime,
            passengers,
            vehicle_type,
            special_instructions,

            distance_km: fare.distance_km,
            base_fee: fare.base_fee,
            per_km_rate: fare.per_km_rate,
            trip_subtotal: fare.trip_subtotal,
            booking_fee: fare.booking_fee,
            total_fare: fare.total_fare
        });

        return res.status(201).json({
            message: "Booking created successfully.",
            booking,
            bookingId: booking.id,
            fare: {
                distance_km: fare.distance_km,
                base_fee: fare.base_fee,
                per_km_rate: fare.per_km_rate,
                trip_subtotal: fare.trip_subtotal,
                booking_fee: fare.booking_fee,
                total_fare: fare.total_fare
            }
        });

    } catch (error) {
        console.error("Booking creation error:", error);

        // Routing or external service errors
        if (
            error.message.includes("address") ||
            error.message.includes("route") ||
            error.message.includes("distance") ||
            error.message.includes("HEIGIT_API_KEY") ||
            error.message.includes("API")
        ) {
            return res.status(502).json({
                message: "We could not calculate your journey distance. Please check your pickup and drop-off addresses and try again."
            });
        }

        return res.status(500).json({
            message: "Unable to create booking.",
            error: error.message
        });
    }
};



export const getBookings = async (req, res) => {
     try { 
        const customer_id = req.user.id; 
        const bookings = await Booking.getBookingByCustomerId(customer_id);

        return res.status(200).json({ bookings }); 

    } catch (error) 
    
    { 
        
        console.error("Fetch customer bookings error:", error);
        
        return res.status(500).json({ message: "Failed to retrieve your bookings." }); 
    } 
};


export const cancelCustomerBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const customerId = req.user?.id;

    if (!customerId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const existingBooking = await Booking.getBookingById(id);

    if (!existingBooking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    if (existingBooking.customer_id !== customerId) {
      return res.status(403).json({
        success: false,
        message: "You cannot cancel another customer's booking.",
      });
    }

    const updatedBooking = await Booking.cancelBooking(id, customerId);

    if (!updatedBooking) {
      return res.status(409).json({
        success: false,
        message:
          "This booking cannot be cancelled because its status does not permit cancellation.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Ride cancelled successfully.",
      booking: updatedBooking,
    });
  } catch (error) {
    console.error("Error cancelling booking:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to cancel ride.",
    });
  }
};

