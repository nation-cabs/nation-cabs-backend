
const VEHICLE_PRICING = {
    "suzuki": {
        category: "7-12 Seater",
        baseFee: 50
    },
    "hyundai": {
        category: "7-12 Seater",
        baseFee: 50
    },
    "suzuki dzire": {
        category: "4 Seater",
        baseFee: 40
    },
    "kia picanto": {
        category: "4 Seater",
        baseFee: 40
    },
    "kia piacanto": {
        category: "4 Seater",
        baseFee: 40
    }
};

const calculateFare = (vehicleType, distanceKm) => {
    if (!vehicleType || typeof vehicleType !== "string") {
        throw new Error("A valid vehicle type is required.");
    }

    if (
        typeof distanceKm !== "number" ||
        !Number.isFinite(distanceKm) ||
        distanceKm <= 0
    ) {
        throw new Error("A valid driving distance is required.");
    }

    const vehicle = VEHICLE_PRICING[vehicleType.trim().toLowerCase()];

    if (!vehicle) {
        throw new Error("Unsupported vehicle type.");
    }

    // Convert distance to hundredths of a kilometre.
    const distanceHundredths = Math.round(distanceKm * 100);
    const roundedDistance = distanceHundredths / 100;

    // Use the higher rate for the entire journey when distance exceeds 3 km.
    const perKmRate = roundedDistance <= 3 ? 17.50 : 12.50;

    // Calculate in cents to avoid common floating-point currency errors.
    const baseFeeCents = Math.round(vehicle.baseFee * 100);
    const rateCents = Math.round(perKmRate * 100);

    const distanceChargeCents = Math.round(
        (distanceHundredths * rateCents) / 100
    );

    const subtotalCents = baseFeeCents + distanceChargeCents;

    const bookingFeeCents = Math.round(subtotalCents * 0.10);

    const totalFareCents = subtotalCents + bookingFeeCents;

    return {
        vehicle_category: vehicle.category,
        distance_km: roundedDistance,
        base_fee: baseFeeCents / 100,
        per_km_rate: perKmRate,
        trip_subtotal: subtotalCents / 100,
        booking_fee: bookingFeeCents / 100,
        total_fare: totalFareCents / 100
    };
};

export default calculateFare;
