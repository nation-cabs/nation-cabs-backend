import express from "express";
import cors from "cors";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import customerRoutes from "./routes/customerRoutes.js"
import adminRoutes from "./routes/adminRoutes.js"
import driverRoutes from "./routes/driverRoutes.js"
import bookingRoutes from "./routes/bookingRoutes.js"
import driverApplicationRoutes from "./routes/driverApplicationRoutes.js"
import dotenv from "dotenv";
dotenv.config();
import hrRoutes from "./routes/hrRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";


const app = express();

app.use(cors({
    origin:  ["http://localhost:5173",
        "https://nationcabs.co.za",
        "https://www.nationcabs.co.za"
    ],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true
}));
app.use(express.json());

app.use(express.urlencoded({ extended: false }));

//============Routes=========================


app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/customer", customerRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/driver", driverRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/driver-applications", driverApplicationRoutes);
app.use("/api/hr", hrRoutes);
app.use("/api/payments", paymentRoutes);

export default app;
