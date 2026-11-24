
import pool from "../config/database.js";

class Driver {
  // Used by the admin dashboard when assigning bookings.
  // The returned id is users.id, which is what bookings.driver_id stores.
  static async getApprovedDrivers() {
    const [rows] = await pool.execute(
      `SELECT
          u.id AS id,
          da.id AS application_id,
          da.first_name,
          da.last_name,
          da.email,
          da.phone
       FROM driver_applications da
       INNER JOIN users u ON u.id = da.user_id
       WHERE LOWER(TRIM(da.application_status)) = 'approved'
         AND LOWER(TRIM(u.role)) = 'driver'
       ORDER BY da.first_name ASC, da.last_name ASC`
    );

    return rows;
  }

  // Retrieve the approved driver's application using the logged-in user ID.
  static async getDriverByUserId(userId) {
    const [rows] = await pool.execute(
      `SELECT
          da.id AS application_id,
          da.user_id,
          da.first_name,
          da.last_name,
          da.email,
          da.phone,
          da.license_number,
          da.license_expiry,
          da.pdp_number,
          da.pdp_expiry,
          da.province,
          da.city,
          da.application_status
       FROM driver_applications da
       INNER JOIN users u ON u.id = da.user_id
       WHERE da.user_id = ?
         AND LOWER(TRIM(da.application_status)) = 'approved'
         AND LOWER(TRIM(u.role)) = 'driver'
       LIMIT 1`,
      [userId]
    );

    return rows[0] || null;
  }
}

export default Driver;
