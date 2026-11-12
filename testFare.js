
import calculateFare from "./services/fareCalculator.js";

const testCases = [
    { vehicle: "Suzuki Dzire", distance: 38.21 },
    { vehicle: "Suzuki Dzire", distance: 3 },
    { vehicle: "Suzuki Dzire", distance: 6 },
    { vehicle: "Suzuki", distance: 6 },
    { vehicle: "Hyundai", distance: 10 },
    { vehicle: "Kia Picanto", distance: 4 }
];

for (const test of testCases) {
    const result = calculateFare(test.vehicle, test.distance);

    console.log("\nVehicle:", test.vehicle);
    console.log("Distance:", test.distance, "km");
    console.log("Fare breakdown:", result);
}
