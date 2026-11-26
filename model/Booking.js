
import pool from "../config/database.js";
import { randomUUID } from "crypto";

class Booking {

  // CREATE BOOKING
  static async createBooking({
    customer_id,
    pickup_location,
    dropoff_location,
    pickup_datetime,
    passengers,
    vehicle_type,
    special_instructions,
    distance_km,
    base_fee,
    per_km_rate,
    trip_subtotal,
    booking_fee,
    total_fare
  }) {
    const id = randomUUID();

    await pool.execute(
      `INSERT INTO bookings (
        id,
        customer_id,
        pickup_location,
        dropoff_location,
        pickup_datetime,
        passengers,
        vehicle_type,
        special_instructions,
        distance_km,
        base_fee,
        per_km_rate,
        trip_subtotal,
        booking_fee,
        total_fare
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        customer_id,
        pickup_location,
        dropoff_location,
        pickup_datetime,
        passengers || 1,
        vehicle_type || "Sedan",
        special_instructions || null,
        distance_km,
        base_fee,
        per_km_rate,
        trip_subtotal,
        booking_fee,
        total_fare
      ]
    );

    return this.getBookingById(id);
  }

  // GET BOOKING BY ID
  static async getBookingById(id) {
    const [rows] = await pool.execute(
      `SELECT *
       FROM bookings
       WHERE id = ?
       LIMIT 1`,
      [id]
    );

    return rows[0] || null;
  }

  // GET CUSTOMER BOOKINGS WITH ASSIGNED DRIVER DETAILS
  static async getBookingByCustomerId(customer_id) {
    const [rows] = await pool.execute(
      `SELECT
        b.id,
        b.customer_id,
        b.driver_id,

        b.pickup_location,
        b.dropoff_location,
        b.pickup_datetime,
        b.passengers,

        b.vehicle_type,
        b.booking_status,

        b.distance_km,
        b.base_fee,
        b.per_km_rate,
        b.trip_subtotal,
        b.booking_fee,
        b.total_fare,

        b.special_instructions,
        b.created_at,
        b.updated_at,

        COALESCE(d.first_name, u.first_name) AS driver_first_name,
        COALESCE(d.last_name, u.last_name) AS driver_last_name,
        COALESCE(d.phone, u.phone) AS driver_phone,

        d.vehicle_type AS driver_vehicle_type,
        d.registration_number AS driver_registration_number

       FROM bookings b

       LEFT JOIN users u
         ON b.driver_id = u.id

       LEFT JOIN drivers d
         ON b.driver_id = d.user_id

       WHERE b.customer_id = ?

       ORDER BY b.pickup_datetime ASC`,
      [customer_id]
    );

    return rows;
  }

  // UPDATE BOOKING
  static async updateBooking(id, updatedBooking) {
    const allowedFields = [
      "pickup_location",
      "dropoff_location",
      "pickup_datetime",
      "passengers",
      "vehicle_type",
      "special_instructions",
      "booking_status"
    ];

    const fields = [];
    const values = [];

    for (const field of allowedFields) {
      if (updatedBooking[field] !== undefined) {
        fields.push(`${field} = ?`);
        values.push(updatedBooking[field]);
      }
    }

    if (fields.length === 0) {
      return this.getBookingById(id);
    }

    values.push(id);

    await pool.execute(
      `UPDATE bookings
       SET ${fields.join(", ")},
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      values
    );

    return this.getBookingById(id);
  }

  // DELETE BOOKING
  static async deleteBooking(id) {
    const [result] = await pool.execute(
      `DELETE FROM bookings
       WHERE id = ?`,
      [id]
    );

    return result.affectedRows > 0;
  }

  // GET ALL BOOKINGS
  static async getAllBookings() {
    const [rows] = await pool.execute(
      `SELECT *
       FROM bookings
       ORDER BY created_at DESC`
    );

    return rows;
  }

  // ASSIGN DRIVER
  static async assignDriver(bookingId, driverId) {
    const [result] = await pool.execute(
      `UPDATE bookings
       SET driver_id = ?,
           booking_status = 'Driver Assigned',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?
         AND LOWER(TRIM(booking_status)) = 'confirmed'`,
      [driverId, bookingId]
    );

    if (result.affectedRows === 0) {
      return null;
    }

    return this.getBookingById(bookingId);
  }

  // GET DRIVER BOOKINGS
  static async getDriverBookings(driver_id) {
    const [rows] = await pool.execute(
      `SELECT *
       FROM bookings
       WHERE driver_id = ?
       ORDER BY pickup_datetime ASC`,
      [driver_id]
    );

    return rows;
  }

  // UPDATE BOOKING STATUS
  static async updateBookingStatus(id, booking_status) {
    await pool.execute(
      `UPDATE bookings
       SET booking_status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [booking_status, id]
    );

    return this.getBookingById(id);
  }

  // CONFIRM BOOKING AFTER PAYMENT
  static async confirmBooking(id) {
    const [result] = await pool.execute(
      `UPDATE bookings
       SET booking_status = 'Confirmed',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?
         AND LOWER(TRIM(booking_status)) = 'payment completed'`,
      [id]
    );

    if (result.affectedRows === 0) {
      return null;
    }

    return this.getBookingById(id);
  }

  // CANCEL BOOKING
  static async cancelBooking(id, customerId) {
    const [result] = await pool.execute(
      `UPDATE bookings
       SET booking_status = 'Cancelled',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?
         AND customer_id = ?
         AND LOWER(booking_status) IN ('pending', 'confirmed')`,
      [id, customerId]
    );

    if (result.affectedRows === 0) {
      return null;
    }

    return this.getBookingById(id);
  }

  // GET ACTIVE DRIVER TRIPS
  static async getDriverActiveTrips(driverUserId) {
    const [rows] = await pool.execute(
      `SELECT *
       FROM bookings
       WHERE driver_id = ?
         AND LOWER(TRIM(booking_status))
             IN ('driver assigned', 'accepted', 'in progress')
       ORDER BY pickup_datetime ASC`,
      [driverUserId]
    );

    return rows;
  }

  // ACCEPT DRIVER BOOKING
  static async acceptDriverBooking(bookingId, driverUserId) {
    const [result] = await pool.execute(
      `UPDATE bookings
       SET booking_status = 'Accepted',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?
         AND driver_id = ?
         AND LOWER(TRIM(booking_status)) = 'driver assigned'`,
      [bookingId, driverUserId]
    );

    if (result.affectedRows === 0) return null;

    return this.getBookingById(bookingId);
  }

  // UPDATE DRIVER TRIP STATUS
  static async updateDriverTripStatus(
    bookingId,
    driverUserId,
    newStatus
  ) {
    const transitions = {
      "In Progress": "accepted",
      "Completed": "in progress"
    };

    const previousStatus = transitions[newStatus];

    if (!previousStatus) {
      throw new Error("Invalid driver trip status.");
    }

    const [result] = await pool.execute(
      `UPDATE bookings
       SET booking_status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?
         AND driver_id = ?
         AND LOWER(TRIM(booking_status)) = ?`,
      [newStatus, bookingId, driverUserId, previousStatus]
    );

    if (result.affectedRows === 0) return null;

    return this.getBookingById(bookingId);
  }

  // GET DRIVER TRIP HISTORY
  static async getDriverTripHistory(driverUserId) {
    const [rows] = await pool.execute(
      `SELECT *
       FROM bookings
       WHERE driver_id = ?
         AND LOWER(TRIM(booking_status))
             IN ('completed', 'cancelled')
       ORDER BY pickup_datetime DESC`,
      [driverUserId]
    );

    return rows;
  }
}

export default Booking;
