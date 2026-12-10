
import { randomUUID } from "crypto";
import { isIP } from "net";

import pool from "../config/database.js";

import {
    PAYFAST_CONFIG,
    validatePayFastConfig,
    generatePayFastSignature,
    verifyPayFastITNSignature
} from "../config/payfast.js";

// =====================================================
// PAYFAST IP VERIFICATION
// =====================================================

const PAYFAST_IP_RANGES = (
    process.env.PAYFAST_IP_RANGES || ""
)
    .split(",")
    .map((range) => range.trim())
    .filter(Boolean);

const ipv4ToNumber = (ip) => {
    return ip.split(".").reduce(
        (result, octet) =>
            ((result * 256) + Number(octet)) >>> 0,
        0
    );
};

const ipMatchesRange = (ip, range) => {
    const [network, prefix] = range.split("/");
    const bits = Number(prefix);

    if (
        isIP(network) !== 4 ||
        !Number.isInteger(bits) ||
        bits < 0 ||
        bits > 32
    ) {
        return false;
    }

    const mask = bits === 0
        ? 0
        : (0xFFFFFFFF << (32 - bits)) >>> 0;

    return (
        ((ipv4ToNumber(ip) & mask) >>> 0) ===
        ((ipv4ToNumber(network) & mask) >>> 0)
    );
};

const isValidPayFastIP = (ip) => {
    if (!ip) return false;

    const cleanIP = ip.replace(/^::ffff:/i, "");

    if (isIP(cleanIP) !== 4) {
        return false;
    }

    return PAYFAST_IP_RANGES.some((range) =>
        ipMatchesRange(cleanIP, range)
    );
};

// =====================================================
// PAYFAST SERVER VALIDATION
// =====================================================

const validateWithPayFast = async (paymentData) => {
    const validationData = Object.fromEntries(
        Object.entries(paymentData).filter(
            ([key]) => key !== "signature"
        )
    );

    const body = new URLSearchParams(validationData).toString();

    const response = await fetch(
        PAYFAST_CONFIG.validationUrl,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body
        }
    );

    if (!response.ok) {
        throw new Error(
            `PayFast validation request failed with HTTP ${response.status}.`
        );
    }

    const result = (await response.text()).trim();

    console.log("PayFast validation response:", result);

    return result === "VALID";
};

// =====================================================
// CREATE PAYFAST PAYMENT
// =====================================================

export const createPayFastPayment = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        validatePayFastConfig();

        const { bookingId } = req.body;
        const customerId = req.user.id;

        if (!bookingId) {
            return res.status(400).json({
                message: "Booking ID is required."
            });
        }

        connection = await pool.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        const [bookings] = await connection.execute(
            `SELECT
                b.id,
                b.customer_id,
                b.total_fare,
                b.booking_status,
                u.first_name,
                u.last_name,
                u.email
             FROM bookings b
             INNER JOIN users u ON b.customer_id = u.id
             WHERE b.id = ?
               AND b.customer_id = ?
             LIMIT 1
             FOR UPDATE`,
            [bookingId, customerId]
        );

        if (bookings.length === 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                message: "Booking not found."
            });
        }

        const booking = bookings[0];
        const amount = Number(booking.total_fare);

        if (!Number.isFinite(amount) || amount <= 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                message: "Invalid booking fare."
            });
        }

        if (
            String(booking.booking_status).trim().toLowerCase() ===
            "cancelled"
        ) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                message: "Payment cannot be made for a cancelled booking."
            });
        }

        // Check whether booking has already been paid.
        const [completedPayments] = await connection.execute(
            `SELECT id
             FROM payments
             WHERE booking_id = ?
               AND LOWER(TRIM(payment_status)) = 'payment completed'
             LIMIT 1`,
            [bookingId]
        );

        if (completedPayments.length > 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(409).json({
                message: "This booking has already been paid."
            });
        }

        // Find an existing pending PayFast payment.
        const [pendingPayments] = await connection.execute(
            `SELECT id, amount
             FROM payments
             WHERE booking_id = ?
               AND provider = 'PayFast'
               AND payment_status = 'Payment Pending'
             ORDER BY created_at DESC
             LIMIT 1`,
            [bookingId]
        );

        let paymentId;

        const currentAmountCents = Math.round(amount * 100);

        if (
            pendingPayments.length > 0 &&
            Math.round(Number(pendingPayments[0].amount) * 100) ===
                currentAmountCents
        ) {
            paymentId = pendingPayments[0].id;

            console.log(
                "Reusing existing pending PayFast payment:",
                paymentId
            );
        } else {
            paymentId = randomUUID();

            await connection.execute(
                `INSERT INTO payments (
                    id,
                    booking_id,
                    provider,
                    amount,
                    currency,
                    payment_status
                )
                VALUES (?, ?, 'PayFast', ?, 'ZAR', 'Payment Pending')`,
                [
                    paymentId,
                    bookingId,
                    amount.toFixed(2)
                ]
            );

            console.log(
                "Created new PayFast payment:",
                paymentId
            );
        }

        await connection.commit();
        transactionStarted = false;

        const paymentData = {
            merchant_id: PAYFAST_CONFIG.merchantId,

            merchant_key: PAYFAST_CONFIG.merchantKey,

            return_url:
                `${PAYFAST_CONFIG.frontendUrl}/payment/success?bookingId=${encodeURIComponent(bookingId)}`,

            cancel_url:
                `${PAYFAST_CONFIG.frontendUrl}/payment/cancel?bookingId=${encodeURIComponent(bookingId)}`,

            notify_url:
                `${PAYFAST_CONFIG.backendUrl}/api/payments/notify`,

            name_first: booking.first_name || "",
            name_last: booking.last_name || "",
            email_address: booking.email,

            m_payment_id: paymentId,

            amount: amount.toFixed(2),

            item_name:
                `Nation Cabs Booking ${booking.id}`.substring(0, 100),

            item_description:
                "Nation Cabs ride booking payment"
        };

        const signature =
            generatePayFastSignature(paymentData);

        return res.status(200).json({
            message: "PayFast payment request created successfully.",
            paymentId,
            paymentUrl: PAYFAST_CONFIG.processUrl,
            paymentData: {
                ...paymentData,
                signature
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error("Create PayFast payment error:", error);

        return res.status(500).json({
            message: "Unable to create payment request."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// =====================================================
// PAYFAST ITN NOTIFICATION
// =====================================================

export const handlePayFastITN = async (req, res) => {
    let connection;

    try {
        // Diagnostic logs
        console.log("\n========== PAYFAST ITN RECEIVED ==========");
        console.log("Received payment ID:", req.body?.m_payment_id);
        console.log("Received payment status:", req.body?.payment_status);
        console.log("PayFast reference:", req.body?.pf_payment_id);
        console.log("Received amount:", req.body?.amount_gross);

        const paymentData = req.body;

        // 1. Validate request body
        if (
            !paymentData ||
            typeof paymentData !== "object" ||
            Array.isArray(paymentData)
        ) {
            console.error("ITN rejected: invalid notification body.");

            return res.status(400).send(
                "Invalid notification data."
            );
        }

        const {
            merchant_id,
            m_payment_id,
            pf_payment_id,
            payment_status,
            amount_gross,
            signature
        } = paymentData;

        // 2. Validate required fields
        if (
            !merchant_id ||
            !m_payment_id ||
            !pf_payment_id ||
            !payment_status ||
            !amount_gross ||
            !signature
        ) {
            console.error("ITN rejected: missing required fields.");

            return res.status(400).send(
                "Missing required fields."
            );
        }

        // 3. Verify merchant ID
        if (
            String(merchant_id) !==
            String(PAYFAST_CONFIG.merchantId)
        ) {
            console.error("ITN rejected: invalid merchant ID.");

            return res.status(400).send(
                "Invalid merchant."
            );
        }

        console.log("Merchant ID verified.");

        // 4. Verify signature
        const signatureValid =
            verifyPayFastITNSignature(paymentData);

        console.log(
            "PayFast ITN signature verification:",
            signatureValid
        );

        if (!signatureValid) {
            console.error("PayFast ITN signature mismatch:", {
                fields: Object.keys(paymentData),
                signaturePosition:
                    Object.keys(paymentData).indexOf("signature"),
                passphraseConfigured:
                    Boolean(PAYFAST_CONFIG.passphrase)
            });

            return res.status(400).send(
                "Invalid signature."
            );
        }

        // 5. Verify source IP if ranges are configured.
        if (PAYFAST_IP_RANGES.length > 0) {
            const sourceIP = req.ip;

            if (!isValidPayFastIP(sourceIP)) {
                console.error(
                    "Rejected PayFast ITN IP:",
                    sourceIP
                );

                return res.status(403).send(
                    "Unrecognised source IP."
                );
            }

            console.log("PayFast source IP verified.");
        }

        // 6. Retrieve payment record.
        const [payments] = await pool.execute(
            `SELECT
                p.id,
                p.booking_id,
                p.amount,
                p.payment_status,
                p.provider_capture_id,
                b.booking_status
             FROM payments p
             INNER JOIN bookings b ON b.id = p.booking_id
             WHERE p.id = ?
               AND p.provider = 'PayFast'
             LIMIT 1`,
            [m_payment_id]
        );

        if (payments.length === 0) {
            console.error(
                "ITN rejected: payment record not found:",
                m_payment_id
            );

            return res.status(404).send(
                "Payment not found."
            );
        }

        const payment = payments[0];

        // 7. Verify payment amount.
        const expectedAmount = Math.round(
            Number(payment.amount) * 100
        );

        const receivedAmount = Math.round(
            Number(amount_gross) * 100
        );

        console.log("Expected amount in cents:", expectedAmount);
        console.log("Received amount in cents:", receivedAmount);

        if (
            !Number.isFinite(receivedAmount) ||
            receivedAmount !== expectedAmount
        ) {
            console.error("PayFast amount mismatch.");

            return res.status(400).send(
                "Payment amount mismatch."
            );
        }

        console.log("Payment amount verified.");

        // 8. Verify notification directly with PayFast.
        const isValidNotification =
            await validateWithPayFast(paymentData);

        console.log(
            "PayFast server validation result:",
            isValidNotification
        );

        if (!isValidNotification) {
            return res.status(400).send(
                "PayFast notification validation failed."
            );
        }

        console.log("PayFast notification successfully validated.");

        // 9. Handle non-completed payments.
        if (payment_status !== "COMPLETE") {
            console.log(
                "PayFast payment is not complete:",
                payment_status
            );

            if (payment_status === "CANCELLED") {
                await pool.execute(
                    `UPDATE payments
                     SET payment_status = 'Cancelled'
                     WHERE id = ?
                       AND payment_status = 'Payment Pending'`,
                    [m_payment_id]
                );
            }

            if (payment_status === "FAILED") {
                await pool.execute(
                    `UPDATE payments
                     SET payment_status = 'Failed'
                     WHERE id = ?
                       AND payment_status = 'Payment Pending'`,
                    [m_payment_id]
                );
            }

            return res.status(200).send(
                "Notification received."
            );
        }

        // 10. Start database transaction.
        connection = await pool.getConnection();

        await connection.beginTransaction();

        // Lock payment and booking rows.
        const [lockedPayments] = await connection.execute(
            `SELECT
                p.id,
                p.payment_status,
                p.provider_capture_id,
                b.booking_status
             FROM payments p
             INNER JOIN bookings b ON b.id = p.booking_id
             WHERE p.id = ?
             FOR UPDATE`,
            [m_payment_id]
        );

        if (lockedPayments.length === 0) {
            await connection.rollback();

            return res.status(404).send(
                "Payment not found."
            );
        }

        const lockedPayment = lockedPayments[0];

        // 11. Prevent duplicate ITN processing.
        if (
            lockedPayment.payment_status === "Payment completed"
        ) {
            await connection.commit();

            console.log(
                "Payment already processed:",
                m_payment_id
            );

            return res.status(200).send(
                "Payment already processed."
            );
        }

        // 12. Check capture reference.
        if (
            lockedPayment.provider_capture_id &&
            lockedPayment.provider_capture_id !== String(pf_payment_id)
        ) {
            await connection.rollback();

            console.error("Payment reference conflict.");

            return res.status(409).send(
                "Payment reference conflict."
            );
        }

        // 13. Update payment record.
        const [updateResult] = await connection.execute(
            `UPDATE payments
             SET payment_status = 'Payment completed',
                 provider_capture_id = ?,
                 paid_at = NOW()
             WHERE id = ?
               AND payment_status = 'Payment Pending'`,
            [
                String(pf_payment_id),
                m_payment_id
            ]
        );

        if (updateResult.affectedRows !== 1) {
            await connection.rollback();

            console.error(
                "Payment status update failed:",
                m_payment_id
            );

            return res.status(409).send(
                "Payment status conflict."
            );
        }

        console.log(
            "Payment database status updated to Payment completed."
        );

        // 14. Confirm booking only if it is still pending.
        if (
            String(lockedPayment.booking_status)
                .trim()
                .toLowerCase() === "pending"
        ) {
            await connection.execute(
                `UPDATE bookings
                 SET booking_status = 'Confirmed'
                 WHERE id = ?
                   AND LOWER(TRIM(booking_status)) = 'pending'`,
                [payment.booking_id]
            );

            console.log(
                "Booking confirmed:",
                payment.booking_id
            );

        } else if (
            String(lockedPayment.booking_status)
                .trim()
                .toLowerCase() === "cancelled"
        ) {
            console.error(
                "Payment received for cancelled booking:",
                payment.booking_id
            );
        }

        // 15. Commit transaction.
        await connection.commit();

        console.log(
            "========== PAYFAST PAYMENT SUCCESSFULLY VERIFIED ==========",
            m_payment_id
        );

        return res.status(200).send(
            "Payment successfully processed."
        );

    } catch (error) {
        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    "Payment transaction rollback error:",
                    rollbackError
                );
            }
        }

        console.error(
            "PayFast ITN error:",
            error
        );

        return res.status(500).send(
            "Unable to process payment notification."
        );

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// =====================================================
// GET PAYMENT STATUS
// =====================================================

export const getPaymentStatus = async (req, res) => {
    try {
        const { bookingId } = req.params;
        const customerId = req.user.id;

        if (!bookingId) {
            return res.status(400).json({
                message: "Booking ID is required."
            });
        }

        const [rows] = await pool.execute(
            `SELECT
                b.id AS booking_id,
                b.booking_status,
                p.id AS payment_id,
                p.payment_status,
                p.amount,
                p.currency,
                p.paid_at
             FROM bookings b
             LEFT JOIN payments p ON p.booking_id = b.id
             WHERE b.id = ?
               AND b.customer_id = ?
             ORDER BY
                CASE
                    WHEN p.payment_status = 'Payment completed' THEN 0
                    WHEN p.payment_status = 'Payment Pending' THEN 1
                    ELSE 2
                END,
                p.created_at DESC
             LIMIT 1`,
            [bookingId, customerId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                message: "Booking not found."
            });
        }

        const result = rows[0];

        return res.status(200).json({
            bookingId: result.booking_id,
            bookingStatus: result.booking_status,
            paymentId: result.payment_id,
            paymentStatus: result.payment_status,
            amount: result.amount,
            currency: result.currency,
            paidAt: result.paid_at
        });

    } catch (error) {
        console.error("Get payment status error:", error);

        return res.status(500).json({
            message: "Unable to retrieve payment status."
        });
    }
};
