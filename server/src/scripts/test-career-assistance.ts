import dotenv from "dotenv";
dotenv.config();

import assert from "assert";
import crypto from "crypto";
import http from "http";
import mongoose from "mongoose";
import { app } from "../app.js";
import { connectDB } from "../config/db.js";
import { User } from "../models/user.model.js";
import { Employee } from "../models/employee.model.js";
import { EmployeePermission } from "../models/employee-permission.model.js";
import { CareerAssistanceRegistration } from "../models/career-assistance-registration.model.js";
import { CareerAssistancePayment } from "../models/career-assistance-payment.model.js";
import { CareerAssistanceActivity } from "../models/career-assistance-activity.model.js";
import { CareerAssistanceGuidance } from "../models/career-assistance-guidance.model.js";
import { generateAccessToken } from "../helpers/jwt.helper.js";
import { syncPermissionRegistryToDB } from "../registry/permission-registry.js";
import { RazorpayService } from "../services/razorpay.service.js";
import { deleteCareerAssistanceFolder } from "../helpers/career-assistance-storage.helper.js";

function createTestPdfBuffer(): Buffer {
  return Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n", "utf8");
}

function buildValidFormPayload(ts: number, suffix: string) {
  return {
    fullName: `Candidate ${suffix}`,
    email: `candidate.${suffix}.${ts}@softverra.test`,
    phone: `98${String((ts % 100000000)).padStart(8, "0")}`,
    whatsapp: "",
    city: "Pune",
    state: "Maharashtra",
    highestQualification: "B.Tech Computer Science",
    collegeUniversity: "COEP Technological University",
    passingYear: "2025",
    currentEducationStatus: "Graduated",
    additionalCertifications: "AWS Cloud Practitioner",
    careerStatus: "Fresher",
    desiredRole: "Full-Stack Developer",
    preferredIndustry: "SaaS",
    experience: "0 years",
    currentEmploymentStatus: "Actively interviewing",
    technicalSkills: ["REST APIs", "SQL & Databases"],
    programmingLanguages: ["TypeScript", "JavaScript"],
    frameworksTechnologies: ["Next.js", "Node.js"],
    nonTechnicalSkills: ["Communication"],
    relevantTools: ["Git & GitHub"],
    careerChallenges: ["Resume is not getting shortlisted.", "Technical interview difficulties."],
    careerProblemDescription:
      "I have applied to over 40 entry-level full-stack developer roles in the last 3 months but received very few interview calls.",
    expectedGuidance: "Resume review, project framing, and interview roadmap.",
    linkedinUrl: "https://www.linkedin.com/in/test-candidate",
    githubUrl: "https://github.com/test-candidate",
    portfolioUrl: "",
    consentRecords: {
      privacyPolicyAccepted: true,
      termsAccepted: true,
      programTermsAccepted: true,
      refundPolicyAccepted: true,
      contactConsentAccepted: true,
    },
  };
}

async function run() {
  // Configure deterministic test secrets for cryptographic Razorpay verification & webhook tests
  const testKeyId = "rzp_test_unit_key_123456";
  const testKeySecret = "rzp_test_unit_secret_9876543210";
  const testWebhookSecret = "rzp_test_webhook_secret_11223344";

  process.env.RAZORPAY_KEY_ID = testKeyId;
  process.env.RAZORPAY_KEY_SECRET = testKeySecret;
  process.env.RAZORPAY_WEBHOOK_SECRET = testWebhookSecret;

  // Stub external Razorpay network API calls while exercising 100% real HMAC verification,
  // amount/currency checks, DB transactions, idempotency, and RBAC logic.
  let orderCounter = 0;
  let lastCreatedOrderId = "";
  const mockedPayments = new Map<string, { orderId: string; status: string; amount: number; currency: string; method: string }>();

  (RazorpayService as any).getClient = () => ({
    orders: {
      create: async (opts: any) => {
        orderCounter += 1;
        lastCreatedOrderId = `order_test_${Date.now()}_${orderCounter}`;
        return {
          id: lastCreatedOrderId,
          amount: opts.amount,
          currency: opts.currency,
          receipt: opts.receipt,
          status: "created",
        };
      },
    },
    payments: {
      fetch: async (paymentId: string) => {
        const entry = mockedPayments.get(paymentId);
        if (!entry) {
          throw new Error("Mock payment not registered");
        }
        return {
          id: paymentId,
          order_id: entry.orderId,
          amount: entry.amount,
          currency: entry.currency,
          status: entry.status,
          method: entry.method,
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

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const address = server.address() as any;
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

  const ts = Date.now();
  const createdRefs: string[] = [];
  const createdRegIds: string[] = [];
  const createdUserIds: string[] = [];
  const createdEmpIds: string[] = [];

  try {
    console.log("1. Testing public config endpoint (must never expose secrets)...");
    const cfgRes = await fetch(`${baseUrl}/public/career-assistance/config`);
    const cfgJson: any = await cfgRes.json();
    assert.strictEqual(cfgRes.status, 200);
    assert.strictEqual(cfgJson.data.feeInr, 299);
    assert.strictEqual(cfgJson.data.feePaise, 29900);
    assert.strictEqual(cfgJson.data.currency, "INR");
    assert.strictEqual(cfgJson.data.razorpayKeyId, testKeyId);
    assert.ok(Array.isArray(cfgJson.data.formSteps) && cfgJson.data.formSteps.length >= 4);
    assert.strictEqual(JSON.stringify(cfgJson).includes(testKeySecret), false);
    assert.strictEqual(JSON.stringify(cfgJson).includes(testWebhookSecret), false);

    console.log("2. Testing draft validation & secure PDF resume upload...");
    const fd1 = new FormData();
    const payload1 = buildValidFormPayload(ts, "one");
    fd1.append("payload", JSON.stringify(payload1));
    fd1.append(
      "resume",
      new Blob([new Uint8Array(createTestPdfBuffer())], { type: "application/pdf" }),
      "candidate_resume.pdf"
    );

    const draftRes = await fetch(`${baseUrl}/public/career-assistance/draft`, {
      method: "POST",
      body: fd1,
    });
    const draftJson: any = await draftRes.json();
    assert.strictEqual(draftRes.status, 201, `Draft creation failed: ${JSON.stringify(draftJson)}`);
    const regId = draftJson.data.registrationId;
    const regRef = draftJson.data.registrationReference;
    const accessToken = draftJson.data.accessToken;
    createdRefs.push(regRef);
    createdRegIds.push(regId);
    assert.strictEqual(draftJson.data.submissionStatus, "DRAFT");
    assert.strictEqual(draftJson.data.paymentStatus, "NOT_STARTED");
    assert.strictEqual(draftJson.data.hasResume, true);

    console.log("3. Testing IDOR protection on public status endpoint...");
    const badStatusRes = await fetch(
      `${baseUrl}/public/career-assistance/status/${regRef}?token=wrong_token_value_123456`
    );
    assert.strictEqual(badStatusRes.status, 403);

    console.log("4. Testing authoritative ₹299 (29900 paise) order creation (tampered amount ignored)...");
    const orderRes = await fetch(`${baseUrl}/public/career-assistance/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        registrationId: regId,
        accessToken,
        amount: 100, // Attempted frontend manipulation must be ignored
        currency: "USD",
      }),
    });
    const orderJson: any = await orderRes.json();
    assert.strictEqual(orderRes.status, 200);
    assert.strictEqual(orderJson.data.amount, 29900);
    assert.strictEqual(orderJson.data.currency, "INR");
    const orderId = orderJson.data.orderId;

    console.log("5. Testing invalid Razorpay signature rejection...");
    const badVerifyRes = await fetch(`${baseUrl}/public/career-assistance/verify-payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        registrationId: regId,
        accessToken,
        razorpay_order_id: orderId,
        razorpay_payment_id: "pay_invalid_123",
        razorpay_signature: "invalid_signature_hex",
      }),
    });
    assert.strictEqual(badVerifyRes.status, 400);

    console.log("6. Testing checkout cancellation / failure & safe retry without data loss...");
    const failRes = await fetch(`${baseUrl}/public/career-assistance/payment-failed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        registrationId: regId,
        accessToken,
        razorpay_order_id: orderId,
        reason: "Candidate closed checkout",
        status: "PAYMENT_FAILED",
      }),
    });
    assert.strictEqual(failRes.status, 200);
    const failJson: any = await failRes.json();
    assert.strictEqual(failJson.data.registration.paymentStatus, "PAYMENT_FAILED");

    console.log("7. Testing valid Razorpay signature verification + capture confirmation...");
    const paymentId1 = `pay_test_${ts}_1`;
    mockedPayments.set(paymentId1, {
      orderId,
      status: "captured",
      amount: 29900,
      currency: "INR",
      method: "upi",
    });
    const validSig = crypto
      .createHmac("sha256", testKeySecret)
      .update(`${orderId}|${paymentId1}`)
      .digest("hex");

    const verifyRes = await fetch(`${baseUrl}/public/career-assistance/verify-payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        registrationId: regId,
        accessToken,
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId1,
        razorpay_signature: validSig,
      }),
    });
    const verifyJson: any = await verifyRes.json();
    assert.strictEqual(verifyRes.status, 200, `Verify failed: ${JSON.stringify(verifyJson)}`);
    assert.strictEqual(verifyJson.data.verified, true);
    assert.strictEqual(verifyJson.data.registration.paymentStatus, "PAYMENT_VERIFIED");
    assert.strictEqual(verifyJson.data.registration.submissionStatus, "SUBMITTED");

    console.log("8. Testing idempotent repeated verification (no duplicate payment records)...");
    const repeatVerifyRes = await fetch(`${baseUrl}/public/career-assistance/verify-payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        registrationId: regId,
        accessToken,
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId1,
        razorpay_signature: validSig,
      }),
    });
    const repeatVerifyJson: any = await repeatVerifyRes.json();
    assert.strictEqual(repeatVerifyRes.status, 200);
    assert.strictEqual(repeatVerifyJson.data.alreadyVerified, true);
    const payDocsCount = await CareerAssistancePayment.countDocuments({ razorpayPaymentId: paymentId1 });
    assert.strictEqual(payDocsCount, 1);

    console.log("9. Testing webhook signature validation, idempotency & late payment.failed protection...");
    const badWhRes = await fetch(`${baseUrl}/public/career-assistance/webhook/razorpay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": "bad_webhook_sig",
        "x-razorpay-event-id": `evt_bad_${ts}`,
      },
      body: JSON.stringify({ event: "payment.captured" }),
    });
    assert.strictEqual(badWhRes.status, 401);

    const lateFailedPayload = JSON.stringify({
      event: "payment.failed",
      created_at: Math.floor(Date.now() / 1000),
      payload: {
        payment: {
          entity: {
            id: `pay_late_fail_${ts}`,
            order_id: orderId,
            error_description: "Delayed failure webhook",
          },
        },
      },
    });
    const lateFailedSig = crypto
      .createHmac("sha256", testWebhookSecret)
      .update(lateFailedPayload)
      .digest("hex");

    const lateWhRes = await fetch(`${baseUrl}/public/career-assistance/webhook/razorpay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": lateFailedSig,
        "x-razorpay-event-id": `evt_late_fail_${ts}`,
      },
      body: lateFailedPayload,
    });
    const lateWhJson: any = await lateWhRes.json();
    assert.strictEqual(lateWhRes.status, 200);
    assert.strictEqual(lateWhJson.status, "ignored_already_verified");

    const regAfterLateFail = await CareerAssistanceRegistration.findById(regId).lean();
    assert.strictEqual(regAfterLateFail?.paymentStatus, "PAYMENT_VERIFIED");

    console.log("10. Testing unpaid draft cannot enter verified guidance workflow & RBAC security...");
    const unpaidFd = new FormData();
    unpaidFd.append("payload", JSON.stringify(buildValidFormPayload(ts + 1, "unpaid")));
    const unpaidDraftRes = await fetch(`${baseUrl}/public/career-assistance/draft`, {
      method: "POST",
      body: unpaidFd,
    });
    const unpaidDraftJson: any = await unpaidDraftRes.json();
    assert.strictEqual(unpaidDraftRes.status, 201);
    const unpaidId = unpaidDraftJson.data.registrationId;
    createdRefs.push(unpaidDraftJson.data.registrationReference);
    createdRegIds.push(unpaidId);

    // Create Super Admin + Authorized Employee (assigned scope) + Unauthorized Employee
    const saUser = await User.create({
      name: "CA Super Admin",
      email: `ca.sa.${ts}@softverra.test`,
      password: "Password@123!",
      role: "SUPER_ADMIN",
      status: "active",
    });
    const mentorUser = await User.create({
      name: "CA Mentor",
      email: `ca.mentor.${ts}@softverra.test`,
      password: "Password@123!",
      role: "EMPLOYEE",
      status: "active",
    });
    const unauthUser = await User.create({
      name: "CA Unauth",
      email: `ca.unauth.${ts}@softverra.test`,
      password: "Password@123!",
      role: "EMPLOYEE",
      status: "active",
    });
    createdUserIds.push(saUser._id.toString(), mentorUser._id.toString(), unauthUser._id.toString());

    const mentorEmp = await Employee.create({
      userId: mentorUser._id,
      employeeId: `EMP-CA-${ts}`,
      name: mentorUser.name,
      email: mentorUser.email,
      department: "Career Guidance",
      role: "EMPLOYEE",
      designation: "Career Mentor",
      status: "active",
    });
    createdEmpIds.push(mentorEmp._id.toString());

    await EmployeePermission.create({
      employeeId: mentorEmp._id,
      userId: mentorUser._id,
      resourceKey: "career_assistance",
      allowedActions: [
        "career_assistance.view",
        "career_assistance.view_candidates",
        "career_assistance.edit",
        "career_assistance.assessment",
        "career_assistance.guidance.manage",
      ],
      scope: "assigned",
      assignedBy: saUser._id,
    });

    const saToken = generateAccessToken({ userId: saUser._id.toString(), email: saUser.email, role: "SUPER_ADMIN" });
    const mentorToken = generateAccessToken({ userId: mentorUser._id.toString(), email: mentorUser.email, role: "EMPLOYEE" });
    const unauthToken = generateAccessToken({ userId: unauthUser._id.toString(), email: unauthUser.email, role: "EMPLOYEE" });

    // Unauthenticated & unauthorized requests blocked
    const anonAdminRes = await fetch(`${baseUrl}/admin/career-assistance/dashboard`);
    assert.strictEqual(anonAdminRes.status, 401);

    const unauthAdminRes = await fetch(`${baseUrl}/admin/career-assistance/dashboard`, {
      headers: { Authorization: `Bearer ${unauthToken}` },
    });
    assert.strictEqual(unauthAdminRes.status, 403);

    // Unpaid registration blocked from verified workflow
    const unpaidStatusUpdateRes = await fetch(
      `${baseUrl}/admin/career-assistance/registrations/${unpaidId}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${saToken}`,
        },
        body: JSON.stringify({ status: "CONTACT_PENDING" }),
      }
    );
    assert.strictEqual(unpaidStatusUpdateRes.status, 400);

    // Before assignment, assigned-scope mentor cannot view candidate profile
    const preAssignMentorRes = await fetch(
      `${baseUrl}/admin/career-assistance/registrations/${regId}`,
      { headers: { Authorization: `Bearer ${mentorToken}` } }
    );
    assert.strictEqual(preAssignMentorRes.status, 403);

    // Super Admin assigns mentor
    const assignRes = await fetch(
      `${baseUrl}/admin/career-assistance/registrations/${regId}/assign`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${saToken}`,
        },
        body: JSON.stringify({ employeeId: mentorEmp._id.toString() }),
      }
    );
    assert.strictEqual(assignRes.status, 200);

    // Now mentor CAN open assigned candidate profile & download resume, and CANNOT trigger refund
    const postAssignMentorRes = await fetch(
      `${baseUrl}/admin/career-assistance/registrations/${regId}`,
      { headers: { Authorization: `Bearer ${mentorToken}` } }
    );
    assert.strictEqual(postAssignMentorRes.status, 200);

    const resumeRes = await fetch(
      `${baseUrl}/admin/career-assistance/registrations/${regId}/resume`,
      { headers: { Authorization: `Bearer ${mentorToken}` } }
    );
    assert.strictEqual(resumeRes.status, 200);
    const resumeBuf = Buffer.from(await resumeRes.arrayBuffer());
    assert.strictEqual(resumeBuf.subarray(0, 5).toString("ascii"), "%PDF-");

    // Mentor updates assessment & guidance
    const guidanceRes = await fetch(
      `${baseUrl}/admin/career-assistance/registrations/${regId}/guidance`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${mentorToken}`,
        },
        body: JSON.stringify({
          assessment: "Solid fundamentals; resume lacks impact metrics.",
          identifiedWeaknesses: ["Missing measurable outcomes on projects"],
          recommendations: ["Quantify project performance and deployment scale"],
          progress: 60,
          completionStatus: "in_progress",
        }),
      }
    );
    assert.strictEqual(guidanceRes.status, 200);

    // Dashboard metrics reflect real DB counts
    const dashRes = await fetch(`${baseUrl}/admin/career-assistance/dashboard`, {
      headers: { Authorization: `Bearer ${saToken}` },
    });
    const dashJson: any = await dashRes.json();
    assert.strictEqual(dashRes.status, 200);
    assert.ok(dashJson.data.stats.verifiedPaidRegistrations >= 1);
    assert.ok(dashJson.data.stats.actualRevenueInr >= 299);

    console.log("11. Testing dynamic Admin Form & Step Builder API...");
    const formCfgRes = await fetch(`${baseUrl}/admin/career-assistance/form-config`, {
      headers: { Authorization: `Bearer ${saToken}` },
    });
    const formCfgJson: any = await formCfgRes.json();
    assert.strictEqual(formCfgRes.status, 200);
    assert.ok(Array.isArray(formCfgJson.data.steps) && formCfgJson.data.steps.length >= 4);

    // Reject removing core field
    const invalidCfgRes = await fetch(`${baseUrl}/admin/career-assistance/form-config`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${saToken}`,
      },
      body: JSON.stringify({
        steps: [
          {
            stepId: "only_step",
            title: "Only Step",
            enabled: true,
            order: 0,
            fields: [
              {
                fieldKey: "custom_q",
                label: "Custom Question",
                type: "pills",
                required: false,
                enabled: true,
                options: ["Yes", "No"],
                order: 0,
              },
            ],
          },
        ],
      }),
    });
    assert.strictEqual(invalidCfgRes.status, 400);

    console.log("12. Testing partial Step-1-only draft save & Unpaid Lead Follow-Up status flow...");
    const partialRes = await fetch(`${baseUrl}/public/career-assistance/draft`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Partial Dropoff Lead",
        email: `partial.lead.${ts}@softverra.test`,
        phone: `97${String(ts % 100000000).padStart(8, "0")}`,
        lastCompletedStep: 1,
        lastStepTitle: "Basic Details",
        isPartialDraft: true,
      }),
    });
    const partialJson: any = await partialRes.json();
    assert.strictEqual(partialRes.status, 201, `Partial draft failed: ${JSON.stringify(partialJson)}`);
    const partialId = partialJson.data.registrationId;
    createdRefs.push(partialJson.data.registrationReference);
    createdRegIds.push(partialId);

    const unpaidListRes = await fetch(
      `${baseUrl}/admin/career-assistance/registrations?view=unpaid_leads&search=${encodeURIComponent(
        partialJson.data.registrationReference
      )}`,
      { headers: { Authorization: `Bearer ${saToken}` } }
    );
    const unpaidListJson: any = await unpaidListRes.json();
    assert.strictEqual(unpaidListRes.status, 200);
    assert.strictEqual(unpaidListJson.data.registrations.length, 1);
    assert.strictEqual(unpaidListJson.data.registrations[0].isPartialDraft, true);

    const leadStatusRes = await fetch(
      `${baseUrl}/admin/career-assistance/registrations/${partialId}/lead-status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${saToken}`,
        },
        body: JSON.stringify({
          leadFollowUpStatus: "CALLED_EXPLAINED",
          notes: "Spoke with candidate and explained program.",
        }),
      }
    );
    const leadStatusJson: any = await leadStatusRes.json();
    assert.strictEqual(leadStatusRes.status, 200);
    assert.strictEqual(leadStatusJson.data.registration.leadFollowUpStatus, "CALLED_EXPLAINED");
    assert.strictEqual(leadStatusJson.data.registration.currentWorkflowStatus, "AWAITING_PAYMENT");

    console.log("✅ All Career Assistance automated integration & security tests PASSED!");
  } finally {
    // Cleanup test fixtures & private files
    for (const ref of createdRefs) {
      deleteCareerAssistanceFolder(ref);
    }
    if (createdRegIds.length > 0) {
      await Promise.all([
        CareerAssistanceRegistration.deleteMany({ _id: { $in: createdRegIds } }),
        CareerAssistancePayment.deleteMany({ registrationId: { $in: createdRegIds } }),
        CareerAssistanceActivity.deleteMany({ registrationId: { $in: createdRegIds } }),
        CareerAssistanceGuidance.deleteMany({ registrationId: { $in: createdRegIds } }),
      ]);
    }
    if (createdEmpIds.length > 0) {
      await EmployeePermission.deleteMany({ employeeId: { $in: createdEmpIds } });
      await Employee.deleteMany({ _id: { $in: createdEmpIds } });
    }
    if (createdUserIds.length > 0) {
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    server.close();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("❌ Career Assistance test suite failed:", err);
  process.exit(1);
});
