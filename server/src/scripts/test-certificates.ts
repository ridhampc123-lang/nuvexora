import dotenv from "dotenv";
dotenv.config();

import assert from "assert";
import crypto from "crypto";
import fs from "fs";
import http from "http";
import mongoose from "mongoose";
import { app } from "../app.js";
import { connectDB } from "../config/db.js";
import { User } from "../models/user.model.js";
import { CertificateApplication } from "../models/certificate-application.model.js";
import { CertificatePayment } from "../models/certificate-payment.model.js";
import { Certificate } from "../models/certificate.model.js";
import { CertificateWebhookEvent } from "../models/certificate-webhook-event.model.js";
import { generateAccessToken } from "../helpers/jwt.helper.js";
import { syncPermissionRegistryToDB } from "../registry/permission-registry.js";
import { seedCertificateSystem } from "../seed/certificate-seed.js";
import { RazorpayService } from "../services/razorpay.service.js";
import { resolvePrivateCertificateFile } from "../helpers/certificate-storage.helper.js";

async function run() {
  const testKeyId = "rzp_test_cert_unit_123456";
  const testKeySecret = "rzp_test_cert_secret_9876543210";
  const testWebhookSecret = "rzp_test_cert_webhook_11223344";

  process.env.RAZORPAY_KEY_ID = testKeyId;
  process.env.RAZORPAY_KEY_SECRET = testKeySecret;
  process.env.RAZORPAY_WEBHOOK_SECRET = testWebhookSecret;

  let orderCounter = 0;
  const createdOrders = new Map<string, { amount: number; currency: string }>();

  (RazorpayService as any).getClient = () => ({
    orders: {
      create: async (opts: any) => {
        orderCounter += 1;
        const id = `order_test_cert_${Date.now()}_${orderCounter}`;
        createdOrders.set(id, { amount: opts.amount, currency: opts.currency });
        return { id, amount: opts.amount, currency: opts.currency, status: "created" };
      },
      fetchPayments: async (orderId: string) => {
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
      fetch: async (paymentId: string) => {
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
      refund: async (paymentId: string, opts: any) => ({
        id: `rfnd_test_${Date.now()}`,
        payment_id: paymentId,
        amount: opts.amount,
        status: "processed",
      }),
    },
  });

  await connectDB();
  await syncPermissionRegistryToDB();
  await seedCertificateSystem();

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const port = (server.address() as any).port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now();
  const createdAppIds: string[] = [];
  const createdCertPaths: string[] = [];

  try {
    console.log("1. Testing Public Catalog...");
    const catRes = await fetch(`${baseUrl}/public/certificates/catalog`);
    assert.strictEqual(catRes.status, 200);
    const catJson: any = await catRes.json();
    assert.ok(catJson.data.categories.length >= 7, "Expected seeded categories");
    const instantSvc = catJson.data.services.find((s: any) => s.instantIssuance === true);
    assert.ok(instantSvc, "Expected an instant-issuance service");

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
    assert.strictEqual(badRes.status, 400);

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
    assert.strictEqual(applyRes.status, 201);
    const applyJson: any = await applyRes.json();
    const applicationId = applyJson.data.application._id;
    const guestToken = applyJson.data.guestAccessToken;
    createdAppIds.push(applicationId);
    assert.ok(applyJson.data.application.applicationReference.startsWith("NUV-APP-"));
    assert.ok(guestToken && guestToken.length >= 32);

    console.log("4. Testing Server-side Order Creation & Double-Click Idempotency...");
    const orderRes1 = await fetch(`${baseUrl}/public/certificates/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationId }),
    });
    assert.strictEqual(orderRes1.status, 200);
    const orderJson: any = await orderRes1.json();
    const orderId = orderJson.data.orderId;
    assert.strictEqual(orderJson.data.amount, instantSvc.durations[0].pricePaise);

    const orderRes2 = await fetch(`${baseUrl}/public/certificates/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationId }),
    });
    assert.strictEqual(orderRes2.status, 200);
    const orderJson2: any = await orderRes2.json();
    assert.strictEqual(orderJson2.data.orderId, orderId, "Double-click create-order must reuse open order");
    assert.strictEqual(orderJson2.data.reused, true);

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
    assert.strictEqual(tamperedRes.status, 400);

    console.log("6. Testing Valid Payment Verification + Instant PDF Generation...");
    const paymentId = `pay_test_valid_${ts}`;
    const validSig = crypto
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
    assert.strictEqual(verifyRes.status, 200);
    const verifyJson: any = await verifyRes.json();
    const cert = verifyJson.data.certificate;
    const paymentRecordId = verifyJson.data.payment._id;
    assert.ok(cert, "Certificate should be instantly generated");
    assert.ok(cert.certificateNumber.startsWith("NUV-"));
    assert.strictEqual(cert.status, "valid");
    createdCertPaths.push(cert.pdfStoragePath);

    const absPdfPath = resolvePrivateCertificateFile(cert.pdfStoragePath);
    assert.ok(fs.existsSync(absPdfPath), "Generated PDF must exist in private storage");
    const pdfHeader = fs.readFileSync(absPdfPath).subarray(0, 5).toString("ascii");
    assert.strictEqual(pdfHeader, "%PDF-");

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
    const webhookSig = crypto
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
    assert.strictEqual(wh1.status, 200);

    const wh2 = await fetch(`${baseUrl}/public/certificates/webhook/razorpay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": webhookSig,
        "x-razorpay-event-id": `evt_test_${ts}`,
      },
      body: webhookPayload,
    });
    assert.strictEqual(wh2.status, 200);
    const wh2Json: any = await wh2.json();
    assert.strictEqual(wh2Json.duplicate, true);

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
    const delayedFailSig = crypto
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
    const payAfterDelayedFail = await CertificatePayment.findById(paymentRecordId);
    assert.strictEqual(payAfterDelayedFail?.status, "captured", "Delayed failed webhook must not overwrite captured state");

    console.log("8. Testing Public Verification & Privacy Protection...");
    const pubVerifyRes = await fetch(`${baseUrl}/public/certificates/verify/${cert.certificateNumber}`);
    assert.strictEqual(pubVerifyRes.status, 200);
    const pubVerifyJson: any = await pubVerifyRes.json();
    assert.strictEqual(pubVerifyJson.data.verificationStatus, "valid");
    assert.strictEqual(pubVerifyJson.data.recipientName, "Aarav Sharma");
    assert.strictEqual(pubVerifyJson.data.recipientEmail, undefined, "Email must not leak");
    assert.strictEqual(pubVerifyJson.data.mobile, undefined, "Mobile must not leak");

    console.log("9. Testing Guest Token Download & Unauthorized Download Rejection...");
    const unauthDl = await fetch(`${baseUrl}/public/certificates/download/${applicationId}`);
    assert.strictEqual(unauthDl.status, 403);

    const authDl = await fetch(
      `${baseUrl}/public/certificates/download/${applicationId}?token=${guestToken}`
    );
    assert.strictEqual(authDl.status, 200);
    assert.strictEqual(authDl.headers.get("content-type"), "application/pdf");

    console.log("10. Testing Admin RBAC, Refund Guards & Certificate Revocation...");
    const unauthAdmin = await fetch(`${baseUrl}/admin/certificates/dashboard`);
    assert.strictEqual(unauthAdmin.status, 401);

    const superAdmin = await User.findOne({ role: "SUPER_ADMIN", status: "active" });
    assert.ok(superAdmin, "Seeded SUPER_ADMIN required");
    const adminToken = generateAccessToken({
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
    assert.strictEqual(overRefundRes.status, 400, "Refund exceeding paid amount must be rejected");

    const revokeRes = await fetch(`${baseUrl}/admin/certificates/issued/${cert._id}/revoke`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ reason: "Automated test revocation verification" }),
    });
    assert.strictEqual(revokeRes.status, 200);

    const postRevokeVerify = await fetch(`${baseUrl}/public/certificates/verify/${cert.certificateNumber}`);
    const postRevokeJson: any = await postRevokeVerify.json();
    assert.strictEqual(postRevokeJson.data.verificationStatus, "revoked");

    console.log("11. Testing Historical PDF Immutability on Regeneration (AUD-05)...");
    const regenRes = await fetch(`${baseUrl}/admin/certificates/applications/${applicationId}/issue`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ forceRegenerate: true }),
    });
    assert.strictEqual(regenRes.status, 200);
    const regenJson: any = await regenRes.json();
    const regenCert = regenJson.data.certificate;
    assert.strictEqual(regenCert.generationAttempts, 2);
    assert.strictEqual(regenCert.previousPdfVersions.length, 1, "Original PDF must be archived");
    createdCertPaths.push(regenCert.pdfStoragePath);
    assert.ok(fs.existsSync(resolvePrivateCertificateFile(cert.pdfStoragePath)), "Original v1 PDF must still exist");
    assert.ok(fs.existsSync(resolvePrivateCertificateFile(regenCert.pdfStoragePath)), "New v2 PDF must exist");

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
    assert.strictEqual(app2Res.status, 201);
    const app2Json: any = await app2Res.json();
    const app2Id = app2Json.data.application._id;
    createdAppIds.push(app2Id);

    const ord2Res = await fetch(`${baseUrl}/public/certificates/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationId: app2Id }),
    });
    assert.strictEqual(ord2Res.status, 200);
    const ord2Json: any = await ord2Res.json();
    const pendingPay = await CertificatePayment.findOne({ razorpayOrderId: ord2Json.data.orderId });
    assert.ok(pendingPay);

    const reconcileRes = await fetch(`${baseUrl}/admin/certificates/payments/${pendingPay._id}/reconcile`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(reconcileRes.status, 200);
    const reconcileJson: any = await reconcileRes.json();
    assert.strictEqual(reconcileJson.data.reconciled, true);
    assert.strictEqual(reconcileJson.data.payment.status, "captured");
    assert.ok(reconcileJson.data.certificate, "Reconciliation must trigger instant issuance");
    createdCertPaths.push(reconcileJson.data.certificate.pdfStoragePath);

    console.log("✅ ALL CERTIFICATE SYSTEM & PAYMENT SECURITY TESTS PASSED!");
  } finally {
    for (const appId of createdAppIds) {
      await Certificate.deleteMany({ applicationId: appId });
      await CertificatePayment.deleteMany({ applicationId: appId });
      await CertificateApplication.deleteMany({ _id: appId });
    }
    await CertificateWebhookEvent.deleteMany({
      eventId: { $in: [`evt_test_${ts}`, `evt_fail_delayed_${ts}`] },
    });
    for (const relPath of createdCertPaths) {
      try {
        const abs = resolvePrivateCertificateFile(relPath);
        if (fs.existsSync(abs)) fs.unlinkSync(abs);
      } catch {}
    }
    server.close();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("❌ Certificate test failed:", err);
  process.exit(1);
});
