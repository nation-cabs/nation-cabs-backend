
import { createHash } from "crypto";

const mode = (process.env.PAYFAST_MODE || "sandbox").toLowerCase();

const isSandbox = mode !== "live";

const PAYFAST_CONFIG = {
    merchantId: process.env.PAYFAST_MERCHANT_ID,
    merchantKey: process.env.PAYFAST_MERCHANT_KEY,
    passphrase: process.env.PAYFAST_PASSPHRASE,

    processUrl: isSandbox
        ? "https://sandbox.payfast.co.za/eng/process"
        : "https://www.payfast.co.za/eng/process",

    validationUrl: isSandbox
        ? "https://sandbox.payfast.co.za/eng/query/validate"
        : "https://www.payfast.co.za/eng/query/validate",

    frontendUrl: process.env.FRONTEND_URL,
    backendUrl: process.env.BACKEND_URL,

    mode
};

// Validate required credentials
const validatePayFastConfig = () => {
    const {
        merchantId,
        merchantKey,
        passphrase
    } = PAYFAST_CONFIG;

    if (!merchantId || !merchantKey || !passphrase) {
        throw new Error(
            "PayFast configuration is incomplete. Check your backend .env file."
        );
    }
};

// Generate PayFast checkout signature
const generatePayFastSignature = (data) => {
    validatePayFastConfig();

    const encodeValue = (value) =>
        encodeURIComponent(String(value).trim())
            .replace(/[!'()*~]/g, (char) =>
                `%${char.charCodeAt(0).toString(16).toUpperCase()}`
            )
            .replace(/%20/g, "+");

    const parameterString = Object.entries(data)
        .filter(([, value]) => value !== "" && value !== null && value !== undefined)
        .map(([key, value]) => `${key}=${encodeValue(value)}`)
        .join("&");

    const signatureString = PAYFAST_CONFIG.passphrase
        ? `${parameterString}&passphrase=${encodeValue(PAYFAST_CONFIG.passphrase)}`
        : parameterString;

    return createHash("md5")
        .update(signatureString)
        .digest("hex");
};


// Verify the signature received in a PayFast ITN notification

const verifyPayFastITNSignature = (data) => {
    validatePayFastConfig();

    const encodeValue = (value) =>
        encodeURIComponent(String(value))
            .replace(/[!'()*~]/g, (char) =>
                `%${char.charCodeAt(0).toString(16).toUpperCase()}`
            )
            .replace(/%20/g, "+");

    const parameters = [];

    // Preserve original PayFast field order.
    // Include empty fields.
    // Stop when the signature field is reached.
    for (const [key, value] of Object.entries(data)) {

        if (key === "signature") {
            break;
        }

        if (value === null || value === undefined) {
            continue;
        }

        parameters.push(
            `${key}=${encodeValue(value)}`
        );
    }

    let parameterString = parameters.join("&");

    if (PAYFAST_CONFIG.passphrase) {
        parameterString +=
            `&passphrase=${encodeValue(
                PAYFAST_CONFIG.passphrase.trim()
            )}`;
    }

    const expectedSignature = createHash("md5")
        .update(parameterString)
        .digest("hex");

    const receivedSignature = String(
        data.signature || ""
    ).toLowerCase();

    return receivedSignature === expectedSignature;
};


export {
    PAYFAST_CONFIG,
    validatePayFastConfig,
    generatePayFastSignature,
    verifyPayFastITNSignature
};
