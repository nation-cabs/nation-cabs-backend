import pool from "../config/database.js";

class Payment {
    static async getSuccessfulPayments() {
        const [rows] = await pool.execute(
            `SELECT
                p.id AS payment_id,
                p.booking_id,
                p.provider,
                p.provider_order_id,
                p.provider_capture_id,
                p.amount,
                p.currency,
                p.payment_status,
                p.created_at,
                p.paid_at,

                b.customer_id,
                b.pickup_location,
                b.dropoff_location,
                b.pickup_datetime,
                b.vehicle_type,
                b.total_fare,

                u.first_name AS customer_first_name,
                u.last_name AS customer_last_name,
                u.email AS customer_email,
                u.phone AS customer_phone

            FROM payments p

            INNER JOIN bookings b
                ON p.booking_id = b.id

            LEFT JOIN users u
                ON b.customer_id = u.id

            WHERE p.payment_status = ?

            ORDER BY COALESCE(p.paid_at, p.created_at) DESC`,
            ["Payment completed"]
        );

        return rows;
    }

    static async getSuccessfulPaymentSummary() {
        const [rows] = await pool.execute(
            `SELECT
                COUNT(*) AS successful_payments,
                COALESCE(SUM(amount), 0) AS total_revenue
             FROM payments
             WHERE payment_status = ?`,
            ["Payment completed"]
        );

        return {
            successfulPayments: Number(rows[0].successful_payments),
            totalRevenue: Number(rows[0].total_revenue)
        };
    }
}

export default Payment;
