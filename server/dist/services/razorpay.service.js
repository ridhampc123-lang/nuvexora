"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RazorpayService = void 0;
const razorpay_1 = __importDefault(require("razorpay"));
const razorpay_utils_js_1 = require("razorpay/dist/utils/razorpay-utils.js");
const career_assistance_constants_js_1 = require("../constants/career-assistance.constants.js");
const api_error_js_1 = require("../utils/api-error.js");
class RazorpayService {
    static getCredentials() {
        const keyId = (process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "").trim();
        const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
        const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim();
        return { keyId, keySecret, webhookSecret };
    }
    static getPublicConfig() {
        const { keyId, keySecret, webhookSecret } = this.getCredentials();
        const isPlaceholder = !keyId ||
            !keySecret ||
            keyId.includes("your_") ||
            keySecret.includes("your_") ||
            keyId === "rzp_test_placeholder";
        if (isPlaceholder) {
            return {
                configured: false,
                mode: "unconfigured",
                keyId: null,
                webhookConfigured: Boolean(webhookSecret && !webhookSecret.includes("your_")),
            };
        }
        const mode = keyId.startsWith("rzp_live_") ? "live" : "test";
        return {
            configured: true,
            mode,
            keyId,
            webhookConfigured: Boolean(webhookSecret && !webhookSecret.includes("your_")),
        };
    }
    static getClient() {
        const { keyId, keySecret } = this.getCredentials();
        const pub = this.getPublicConfig();
        if (!pub.configured) {
            throw new api_error_js_1.ApiError(503, "Razorpay payment gateway is not configured yet. Please configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the server.");
        }
        return new razorpay_1.default({
            key_id: keyId,
            key_secret: keySecret,
        });
    }
    /**
     * Creates an authoritative ₹299 (29900 paise) INR Razorpay Order.
     * Never accepts amount or currency from the client.
     */
    static async createCareerAssistanceOrder(params) {
        const client = this.getClient();
        const order = await client.orders.create({
            amount: career_assistance_constants_js_1.CAREER_ASSISTANCE_FEE_PAISE,
            currency: career_assistance_constants_js_1.CAREER_ASSISTANCE_CURRENCY,
            receipt: params.registrationReference.slice(0, 40),
            notes: {
                program: career_assistance_constants_js_1.CAREER_ASSISTANCE_PROGRAM_NAME,
                registrationReference: params.registrationReference,
                registrationId: params.registrationId,
                candidateEmail: params.candidateEmail,
                candidateName: params.candidateName,
            },
        });
        if (!order ||
            !order.id ||
            Number(order.amount) !== career_assistance_constants_js_1.CAREER_ASSISTANCE_FEE_PAISE ||
            order.currency !== career_assistance_constants_js_1.CAREER_ASSISTANCE_CURRENCY) {
            throw new api_error_js_1.ApiError(502, "Razorpay returned an invalid order configuration.");
        }
        return order;
    }
    /**
     * Verifies checkout payment signature using Razorpay's official helper
     * and backend secret (timing-safe HMAC-SHA256 inside official SDK).
     */
    static verifyCheckoutSignature(params) {
        const { keySecret } = this.getCredentials();
        if (!keySecret) {
            throw new api_error_js_1.ApiError(503, "Razorpay verification secret is not configured.");
        }
        try {
            return (0, razorpay_utils_js_1.validatePaymentVerification)({
                order_id: params.razorpayOrderId,
                payment_id: params.razorpayPaymentId,
            }, params.razorpaySignature, keySecret);
        }
        catch {
            return false;
        }
    }
    /**
     * Verifies webhook signature using the raw request body and RAZORPAY_WEBHOOK_SECRET.
     */
    static verifyWebhookSignature(rawBody, signature) {
        const { webhookSecret } = this.getCredentials();
        if (!webhookSecret || webhookSecret.includes("your_")) {
            return false;
        }
        if (!rawBody || !signature) {
            return false;
        }
        const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : rawBody;
        try {
            return (0, razorpay_utils_js_1.validateWebhookSignature)(bodyStr, signature, webhookSecret);
        }
        catch {
            return false;
        }
    }
    /**
     * Fetches authoritative payment details from Razorpay API to verify amount,
     * currency, order association, and captured status.
     */
    static async fetchAndValidatePayment(params) {
        const client = this.getClient();
        const payment = await client.payments.fetch(params.paymentId);
        if (!payment) {
            throw new api_error_js_1.ApiError(400, "Unable to retrieve payment record from Razorpay.");
        }
        const amount = Number(payment.amount);
        const currency = String(payment.currency || "").toUpperCase();
        const orderId = String(payment.order_id || "");
        const status = String(payment.status || "").toLowerCase();
        if (orderId !== params.expectedOrderId) {
            throw new api_error_js_1.ApiError(400, "Razorpay payment order mismatch detected.");
        }
        if (amount !== career_assistance_constants_js_1.CAREER_ASSISTANCE_FEE_PAISE || currency !== career_assistance_constants_js_1.CAREER_ASSISTANCE_CURRENCY) {
            throw new api_error_js_1.ApiError(400, `Payment amount or currency mismatch (expected ₹299 INR, received ${amount} ${currency}).`);
        }
        // If authorized (rare auto-capture race), attempt capture or mark pending
        if (status === "authorized") {
            try {
                const captured = await client.payments.capture(params.paymentId, career_assistance_constants_js_1.CAREER_ASSISTANCE_FEE_PAISE, career_assistance_constants_js_1.CAREER_ASSISTANCE_CURRENCY);
                return {
                    verified: String(captured.status).toLowerCase() === "captured",
                    status: String(captured.status).toLowerCase(),
                    amount,
                    currency,
                    method: captured.method || payment.method,
                    capturedAt: new Date(),
                };
            }
            catch {
                return {
                    verified: false,
                    status: "authorized",
                    amount,
                    currency,
                    method: payment.method,
                };
            }
        }
        return {
            verified: status === "captured",
            status,
            amount,
            currency,
            method: payment.method,
            capturedAt: payment.created_at ? new Date(Number(payment.created_at) * 1000) : new Date(),
        };
    }
    /**
     * Initiates a Razorpay refund for a captured payment.
     */
    static async initiateRefund(params) {
        const client = this.getClient();
        return client.payments.refund(params.paymentId, {
            amount: params.amountPaise || career_assistance_constants_js_1.CAREER_ASSISTANCE_FEE_PAISE,
            notes: params.notes,
        });
    }
    /**
     * Creates an authoritative dynamic Razorpay Order for certificate applications.
     * Never accepts amount or currency from the client.
     */
    static async createDynamicOrder(params) {
        const client = this.getClient();
        const currency = (params.currency || "INR").toUpperCase();
        const amountPaise = Math.round(Number(params.amountPaise));
        if (!Number.isFinite(amountPaise) || amountPaise < 100) {
            throw new api_error_js_1.ApiError(400, "Invalid order amount. Minimum payable amount is ₹1.");
        }
        const order = await client.orders.create({
            amount: amountPaise,
            currency,
            receipt: params.receipt.slice(0, 40),
            notes: params.notes || {},
        });
        if (!order ||
            !order.id ||
            Number(order.amount) !== amountPaise ||
            String(order.currency).toUpperCase() !== currency) {
            throw new api_error_js_1.ApiError(502, "Razorpay returned an invalid order configuration.");
        }
        return order;
    }
    /**
     * Fetches authoritative payment details from Razorpay API for dynamic amounts
     * to verify amount, currency, order association, and captured status.
     */
    static async fetchAndValidateDynamicPayment(params) {
        const client = this.getClient();
        const payment = await client.payments.fetch(params.paymentId);
        const expectedCurrency = (params.expectedCurrency || "INR").toUpperCase();
        if (!payment) {
            throw new api_error_js_1.ApiError(400, "Unable to retrieve payment record from Razorpay.");
        }
        const amount = Number(payment.amount);
        const currency = String(payment.currency || "").toUpperCase();
        const orderId = String(payment.order_id || "");
        const status = String(payment.status || "").toLowerCase();
        if (orderId !== params.expectedOrderId) {
            throw new api_error_js_1.ApiError(400, "Razorpay payment order mismatch detected.");
        }
        if (amount !== params.expectedAmountPaise || currency !== expectedCurrency) {
            throw new api_error_js_1.ApiError(400, `Payment amount or currency mismatch (expected ${params.expectedAmountPaise} ${expectedCurrency}, received ${amount} ${currency}).`);
        }
        if (status === "authorized") {
            try {
                const captured = await client.payments.capture(params.paymentId, params.expectedAmountPaise, expectedCurrency);
                return {
                    verified: String(captured.status).toLowerCase() === "captured",
                    status: String(captured.status).toLowerCase(),
                    amount,
                    currency,
                    method: captured.method || payment.method,
                    capturedAt: new Date(),
                };
            }
            catch {
                return {
                    verified: false,
                    status: "authorized",
                    amount,
                    currency,
                    method: payment.method,
                };
            }
        }
        return {
            verified: status === "captured",
            status,
            amount,
            currency,
            method: payment.method,
            capturedAt: payment.created_at ? new Date(Number(payment.created_at) * 1000) : new Date(),
        };
    }
}
exports.RazorpayService = RazorpayService;
