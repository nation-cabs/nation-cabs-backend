import bcrypt from "bcryptjs";
import crypto from "crypto";
import User from "../model/User.js";
import { sendPasswordResetEmail } from "../services/emailService.js";

// ================= FORGOT PASSWORD =================

export const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        const user = await User.findUserByEmail(email);

        // Always return the same response to avoid revealing accounts.
        const message =
            "If an account exists with this email, a password reset link will be sent.";

        if (!user || !user.is_verified) {
            return res.status(200).json({ message });
        }

        // Generate a secure random token
        const resetToken = crypto.randomBytes(32).toString("hex");

        // Hash token before storing it
        const tokenHash = crypto
            .createHash("sha256")
            .update(resetToken)
            .digest("hex");

        // Token expires in 15 minutes
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

        await User.savePasswordResetToken(
            email,
            tokenHash,
            expiresAt
        );

        await sendPasswordResetEmail(email, resetToken);

        return res.status(200).json({ message });

    } catch (error) {
        console.error("FORGOT PASSWORD ERROR:", error);

        return res.status(500).json({
            message: "Unable to process your request. Please try again."
        });
    }
};


// ================= RESET PASSWORD =================

export const resetPassword = async (req, res) => {
    try {
        const { token } = req.params;
        const { password, confirmPassword } = req.body;

        if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
            return res.status(400).json({
                message: "Invalid or expired password reset link."
            });
        }

        if (!password || !confirmPassword) {
            return res.status(400).json({
                message: "Please complete all password fields."
            });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({
                message: "Passwords do not match."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters."
            });
        }

        // Hash the incoming token
        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        // Hash the new password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Update password and invalidate token
        const updated = await User.resetPassword(
            tokenHash,
            hashedPassword
        );

        if (!updated) {
            return res.status(400).json({
                message: "Invalid or expired password reset link."
            });
        }

        return res.status(200).json({
            message: "Your password has been reset successfully. You can now log in."
        });

    } catch (error) {
        console.error("RESET PASSWORD ERROR:", error);

        return res.status(500).json({
            message: "Unable to reset password. Please try again."
        });
    }
};