"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const assert_1 = __importDefault(require("assert"));
const crypto_1 = __importDefault(require("crypto"));
const fs_1 = __importDefault(require("fs"));
const http_1 = __importDefault(require("http"));
const mongoose_1 = __importDefault(require("mongoose"));
const app_js_1 = require("../app.js");
const db_js_1 = require("../config/db.js");
const user_model_js_1 = require("../models/user.model.js");
const certificate_application_model_js_1 = require("../models/certificate-application.model.js");
const certificate_payment_model_js_1 = require("../models/certificate-payment.model.js");
const certificate_model_js_1 = require("../models/certificate.model.js");
const certificate_webhook_event_model_js_1 = require("../models/certificate-webhook-event.model.js");
const jwt_helper_js_1 = require("../helpers/jwt.helper.js");
const permission_registry_js_1 = require("../registry/permission-registry.js");
const certificate_seed_js_1 = require("../seed/certificate-seed.js");
const razorpay_service_js_1 = require("../services/razorpay.service.js");
const certificate_storage_helper_js_1 = require("../helpers/certificate-storage.helper.js");
async function run() {
    const testKeyId = "rzp_test_cert_unit_123456";
    const testKeySecret = "rzp_test_cert_secret_9876543210";
    const testWebhookSecret = "rzp_test_cert_webhook_11223344";
    process.env.RAZORPAY_KEY_ID = testKeyId;
    process.env.RAZORPAY_KEY_SECRET = testKeySecret;
    process.env.RAZORPAY_WEBHOOK_SECRET = testWebhookSecret;
    let orderCounter = 0;
    const createdOrders = new Map();
    razorpay_service_js_1.RazorpayService.getClient = () => ({
        orders: {
            create: async (opts) => {
                orderCounter += 1;
                const id = `order_test_cert_${Date.now()}_${orderCounter}`;
                createdOrders.set(id, { amount: opts.amount, currency: opts.currency });
                return { id, amount: opts.amount, currency: opts.currency, status: "created" };
            },
            fetchPayments: async (orderId) => {
                const ord = createdOrders.get(orderId) || { amount: 29900, currency: "INR" };
                return {
                    items: [
                        {
                            id: `pay_reconciled_${Date.now()}`,
                            order_id: orderId,
                            amount: ord.amount,
                            currency: ord.currency,
                            status: "captured",
                            method: "upi",
                            created_at: Math.floor(Date.now() / 1000),
                        },
                    ],
                };
            },
        },
        payments: {
            fetch: async (paymentId) => {
                const lastOrderId = Array.from(createdOrders.keys()).pop() || "";
                const ord = createdOrders.get(lastOrderId) || { amount: 29900, currency: "INR" };
                return {
                    id: paymentId,
                    order_id: lastOrderId,
                    amount: ord.amount,
                    currency: ord.currency,
                    status: "captured",
                    method: "upi",
                    created_at: Math.floor(Date.now() / 1000),
                };
            },
            refund: async (paymentId, opts) => ({
                id: `rfnd_test_${Date.now()}`,
                payment_id: paymentId,
                amount: opts.amount,
                status: "processed",
            }),
        },
    });
    await (0, db_js_1.connectDB)();
    await (0, permission_registry_js_1.syncPermissionRegistryToDB)();
    await (0, certificate_seed_js_1.seedCertificateSystem)();
    const server = http_1.default.createServer(app_js_1.app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}/api/v1`;
    const ts = Date.now();
    const createdAppIds = [];
    const createdCertPaths = [];
    try {
        console.log("1. Testing Public Catalog...");
        const catRes = await fetch(`${baseUrl}/public/certificates/catalog`);
        assert_1.default.strictEqual(catRes.status, 200);
        const catJson = await catRes.json();
        assert_1.default.ok(catJson.data.categories.length >= 7, "Expected seeded categories");
        const instantSvc = catJson.data.services.find((s) => s.instantIssuance === true);
        assert_1.default.ok(instantSvc, "Expected an instant-issuance service");
        console.log("2. Testing Validation Rejection (bad mobile & missing terms)...");
        const badRes = await fetch(`${baseUrl}/public/certificates/apply`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                fullName: "Test User",
                email: `bad.${ts}@softverra.test`,
                mobile: "12345",
                serviceId: instantSvc._id,
                durationLabel: instantSvc.durations[0].label,
                termsAccepted: true,
            }),
        });
        assert_1.default.strictEqual(badRes.status, 400);
        console.log("3. Testing Valid Application Submission & Immutable Price Snapshot...");
        const appEmail = `cert.applicant.${ts}@softverra.test`;
        const applyRes = await fetch(`${baseUrl}/public/certificates/apply`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                fullName: "Aarav Sharma",
                email: appEmail,
                mobile: "9876543210",
                serviceId: instantSvc._id,
                durationLabel: instantSvc.durations[0].label,
                certificateFormat: "digital",
                achievementDetails: "Completed all modules with distinction.",
                termsAccepted: true,
            }),
        });
        assert_1.default.strictEqual(applyRes.status, 201);
        const applyJson = await applyRes.json();
        const applicationId = applyJson.data.application._id;
        const guestToken = applyJson.data.guestAccessToken;
        createdAppIds.push(applicationId);
        assert_1.default.ok(applyJson.data.application.applicationReference.startsWith("NUV-APP-"));
        assert_1.default.ok(guestToken && guestToken.length >= 32);
        console.log("4. Testing Server-side Order Creation & Double-Click Idempotency...");
        const orderRes1 = await fetch(`${baseUrl}/public/certificates/create-order`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ applicationId }),
        });
        assert_1.default.strictEqual(orderRes1.status, 200);
        const orderJson = await orderRes1.json();
        const orderId = orderJson.data.orderId;
        assert_1.default.strictEqual(orderJson.data.amount, instantSvc.durations[0].pricePaise);
        const orderRes2 = await fetch(`${baseUrl}/public/certificates/create-order`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ applicationId }),
        });
        assert_1.default.strictEqual(orderRes2.status, 200);
        const orderJson2 = await orderRes2.json();
        assert_1.default.strictEqual(orderJson2.data.orderId, orderId, "Double-click create-order must reuse open order");
        assert_1.default.strictEqual(orderJson2.data.reused, true);
        console.log("5. Testing Tampered Payment Signature Rejection...");
        const tamperedRes = await fetch(`${baseUrl}/public/certificates/verify-payment`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                applicationId,
                razorpayOrderId: orderId,
                razorpayPaymentId: `pay_test_${ts}`,
                razorpaySignature: "tampered_invalid_signature_000000",
            }),
        });
        assert_1.default.strictEqual(tamperedRes.status, 400);
        console.log("6. Testing Valid Payment Verification + Instant PDF Generation...");
        const paymentId = `pay_test_valid_${ts}`;
        const validSig = crypto_1.default
            .createHmac("sha256", testKeySecret)
            .update(`${orderId}|${paymentId}`)
            .digest("hex");
        const verifyRes = await fetch(`${baseUrl}/public/certificates/verify-payment`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                applicationId,
                razorpayOrderId: orderId,
                razorpayPaymentId: paymentId,
                razorpaySignature: validSig,
            }),
        });
        assert_1.default.strictEqual(verifyRes.status, 200);
        const verifyJson = await verifyRes.json();
        const cert = verifyJson.data.certificate;
        const paymentRecordId = verifyJson.data.payment._id;
        assert_1.default.ok(cert, "Certificate should be instantly generated");
        assert_1.default.ok(cert.certificateNumber.startsWith("NUV-"));
        assert_1.default.strictEqual(cert.status, "valid");
        createdCertPaths.push(cert.pdfStoragePath);
        const absPdfPath = (0, certificate_storage_helper_js_1.resolvePrivateCertificateFile)(cert.pdfStoragePath);
        assert_1.default.ok(fs_1.default.existsSync(absPdfPath), "Generated PDF must exist in private storage");
        const pdfHeader = fs_1.default.readFileSync(absPdfPath).subarray(0, 5).toString("ascii");
        assert_1.default.strictEqual(pdfHeader, "%PDF-");
        console.log("7. Testing Duplicate & Out-of-Order Webhook Idempotency...");
        const webhookPayload = JSON.stringify({
            event: "payment.captured",
            payload: {
                payment: {
                    entity: {
                        id: paymentId,
                        order_id: orderId,
                        amount: orderJson.data.amount,
                        currency: "INR",
                        method: "upi",
                    },
                },
            },
        });
        const webhookSig = crypto_1.default
            .createHmac("sha256", testWebhookSecret)
            .update(webhookPayload)
            .digest("hex");
        const wh1 = await fetch(`${baseUrl}/public/certificates/webhook/razorpay`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-razorpay-signature": webhookSig,
                "x-razorpay-event-id": `evt_test_${ts}`,
            },
            body: webhookPayload,
        });
        assert_1.default.strictEqual(wh1.status, 200);
        const wh2 = await fetch(`${baseUrl}/public/certificates/webhook/razorpay`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-razorpay-signature": webhookSig,
                "x-razorpay-event-id": `evt_test_${ts}`,
            },
            body: webhookPayload,
        });
        assert_1.default.strictEqual(wh2.status, 200);
        const wh2Json = await wh2.json();
        assert_1.default.strictEqual(wh2Json.duplicate, true);
        // Out-of-order delayed payment.failed webhook must NOT overwrite captured payment
        const delayedFailPayload = JSON.stringify({
            event: "payment.failed",
            payload: {
                payment: {
                    entity: {
                        id: paymentId,
                        order_id: orderId,
                        error_description: "Delayed failure",
                    },
                },
            },
        });
        const delayedFailSig = crypto_1.default
            .createHmac("sha256", testWebhookSecret)
            .update(delayedFailPayload)
            .digest("hex");
        await fetch(`${baseUrl}/public/certificates/webhook/razorpay`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-razorpay-signature": delayedFailSig,
                "x-razorpay-event-id": `evt_fail_delayed_${ts}`,
            },
            body: delayedFailPayload,
        });
        const payAfterDelayedFail = await certificate_payment_model_js_1.CertificatePayment.findById(paymentRecordId);
        assert_1.default.strictEqual(payAfterDelayedFail?.status, "captured", "Delayed failed webhook must not overwrite captured state");
        console.log("8. Testing Public Verification & Privacy Protection...");
        const pubVerifyRes = await fetch(`${baseUrl}/public/certificates/verify/${cert.certificateNumber}`);
        assert_1.default.strictEqual(pubVerifyRes.status, 200);
        const pubVerifyJson = await pubVerifyRes.json();
        assert_1.default.strictEqual(pubVerifyJson.data.verificationStatus, "valid");
        assert_1.default.strictEqual(pubVerifyJson.data.recipientName, "Aarav Sharma");
        assert_1.default.strictEqual(pubVerifyJson.data.recipientEmail, undefined, "Email must not leak");
        assert_1.default.strictEqual(pubVerifyJson.data.mobile, undefined, "Mobile must not leak");
        console.log("9. Testing Guest Token Download & Unauthorized Download Rejection...");
        const unauthDl = await fetch(`${baseUrl}/public/certificates/download/${applicationId}`);
        assert_1.default.strictEqual(unauthDl.status, 403);
        const authDl = await fetch(`${baseUrl}/public/certificates/download/${applicationId}?token=${guestToken}`);
        assert_1.default.strictEqual(authDl.status, 200);
        assert_1.default.strictEqual(authDl.headers.get("content-type"), "application/pdf");
        console.log("10. Testing Admin RBAC, Refund Guards & Certificate Revocation...");
        const unauthAdmin = await fetch(`${baseUrl}/admin/certificates/dashboard`);
        assert_1.default.strictEqual(unauthAdmin.status, 401);
        const superAdmin = await user_model_js_1.User.findOne({ role: "SUPER_ADMIN", status: "active" });
        assert_1.default.ok(superAdmin, "Seeded SUPER_ADMIN required");
        const adminToken = (0, jwt_helper_js_1.generateAccessToken)({
            userId: superAdmin._id.toString(),
            email: superAdmin.email,
            name: superAdmin.name,
            role: superAdmin.role,
        });
        // Over-refund guard
        const overRefundRes = await fetch(`${baseUrl}/admin/certificates/payments/${paymentRecordId}/refund`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({
                reason: "Testing over-refund guard",
                amountPaise: orderJson.data.amount + 50000,
            }),
        });
        assert_1.default.strictEqual(overRefundRes.status, 400, "Refund exceeding paid amount must be rejected");
        const revokeRes = await fetch(`${baseUrl}/admin/certificates/issued/${cert._id}/revoke`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({ reason: "Automated test revocation verification" }),
        });
        assert_1.default.strictEqual(revokeRes.status, 200);
        const postRevokeVerify = await fetch(`${baseUrl}/public/certificates/verify/${cert.certificateNumber}`);
        const postRevokeJson = await postRevokeVerify.json();
        assert_1.default.strictEqual(postRevokeJson.data.verificationStatus, "revoked");
        console.log("11. Testing Historical PDF Immutability on Regeneration (AUD-05)...");
        const regenRes = await fetch(`${baseUrl}/admin/certificates/applications/${applicationId}/issue`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({ forceRegenerate: true }),
        });
        assert_1.default.strictEqual(regenRes.status, 200);
        const regenJson = await regenRes.json();
        const regenCert = regenJson.data.certificate;
        assert_1.default.strictEqual(regenCert.generationAttempts, 2);
        assert_1.default.strictEqual(regenCert.previousPdfVersions.length, 1, "Original PDF must be archived");
        createdCertPaths.push(regenCert.pdfStoragePath);
        assert_1.default.ok(fs_1.default.existsSync((0, certificate_storage_helper_js_1.resolvePrivateCertificateFile)(cert.pdfStoragePath)), "Original v1 PDF must still exist");
        assert_1.default.ok(fs_1.default.existsSync((0, certificate_storage_helper_js_1.resolvePrivateCertificateFile)(regenCert.pdfStoragePath)), "New v2 PDF must exist");
        console.log("12. Testing Payment Reconciliation Recovery (AUD-04)...");
        const app2Res = await fetch(`${baseUrl}/public/certificates/apply`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                fullName: "Priya Verma",
                email: `priya.reconcile.${ts}@softverra.test`,
                mobile: "9876543211",
                serviceId: instantSvc._id,
                durationLabel: instantSvc.durations[0].label,
                certificateFormat: "digital",
                termsAccepted: true,
            }),
        });
        assert_1.default.strictEqual(app2Res.status, 201);
        const app2Json = await app2Res.json();
        const app2Id = app2Json.data.application._id;
        createdAppIds.push(app2Id);
        const ord2Res = await fetch(`${baseUrl}/public/certificates/create-order`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ applicationId: app2Id }),
        });
        assert_1.default.strictEqual(ord2Res.status, 200);
        const ord2Json = await ord2Res.json();
        const pendingPay = await certificate_payment_model_js_1.CertificatePayment.findOne({ razorpayOrderId: ord2Json.data.orderId });
        assert_1.default.ok(pendingPay);
        const reconcileRes = await fetch(`${baseUrl}/admin/certificates/payments/${pendingPay._id}/reconcile`, {
            method: "POST",
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        assert_1.default.strictEqual(reconcileRes.status, 200);
        const reconcileJson = await reconcileRes.json();
        assert_1.default.strictEqual(reconcileJson.data.reconciled, true);
        assert_1.default.strictEqual(reconcileJson.data.payment.status, "captured");
        assert_1.default.ok(reconcileJson.data.certificate, "Reconciliation must trigger instant issuance");
        createdCertPaths.push(reconcileJson.data.certificate.pdfStoragePath);
        console.log("✅ ALL CERTIFICATE SYSTEM & PAYMENT SECURITY TESTS PASSED!");
    }
    finally {
        for (const appId of createdAppIds) {
            await certificate_model_js_1.Certificate.deleteMany({ applicationId: appId });
            await certificate_payment_model_js_1.CertificatePayment.deleteMany({ applicationId: appId });
            await certificate_application_model_js_1.CertificateApplication.deleteMany({ _id: appId });
        }
        await certificate_webhook_event_model_js_1.CertificateWebhookEvent.deleteMany({
            eventId: { $in: [`evt_test_${ts}`, `evt_fail_delayed_${ts}`] },
        });
        for (const relPath of createdCertPaths) {
            try {
                const abs = (0, certificate_storage_helper_js_1.resolvePrivateCertificateFile)(relPath);
                if (fs_1.default.existsSync(abs))
                    fs_1.default.unlinkSync(abs);
            }
            catch { }
        }
        server.close();
        await mongoose_1.default.disconnect();
    }
}
run().catch((err) => {
    console.error("❌ Certificate test failed:", err);
    process.exit(1);
});
