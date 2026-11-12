
const HEIGIT_API_KEY = process.env.HEIGIT_API_KEY;

const GEOCODING_URL = "https://api.heigit.org/pelias/v1/search";
const MATRIX_URL =
    "https://api.heigit.org/openrouteservice/v2/matrix/driving-car";

/**
 * Convert an address into longitude and latitude.
 */
const geocodeAddress = async (address) => {
    if (!address || typeof address !== "string" || !address.trim()) {
        throw new Error("A valid address is required.");
    }

    const params = new URLSearchParams({
        text: address.trim(),
        "boundary.country": "ZAF",
        size: "1"
    });

    const response = await fetch(`${GEOCODING_URL}?${params}`, {
        method: "GET",
        headers: {
            Authorization: HEIGIT_API_KEY
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.error || "Unable to find the specified address."
        );
    }

    const coordinates = data.features?.[0]?.geometry?.coordinates;

    if (!coordinates || coordinates.length < 2) {
        throw new Error(`Could not locate address: ${address}`);
    }

    // ORS expects [longitude, latitude].
    return coordinates;
};

/**
 * Calculate driving distance between two addresses.
 * Returns distance in kilometres.
 */
const getDrivingDistance = async (pickup, dropoff) => {
    if (!HEIGIT_API_KEY) {
        throw new Error("HEIGIT_API_KEY is not configured.");
    }

    const pickupCoordinates = await geocodeAddress(pickup);
    const dropoffCoordinates = await geocodeAddress(dropoff);

    const response = await fetch(MATRIX_URL, {
        method: "POST",
        headers: {
            Authorization: HEIGIT_API_KEY,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            locations: [
                pickupCoordinates,
                dropoffCoordinates
            ],
            sources: ["0"],
            destinations: ["1"],
            metrics: ["distance"],
            units: "m"
        })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.error?.message ||
            data.error ||
            "Unable to calculate driving distance."
        );
    }

    const distanceMeters = data.distances?.[0]?.[0];

    if (
        distanceMeters === null ||
        distanceMeters === undefined ||
        !Number.isFinite(distanceMeters)
    ) {
        throw new Error("No driving route could be found.");
    }

    return Number((distanceMeters / 1000).toFixed(2));
};

export { geocodeAddress, getDrivingDistance };
