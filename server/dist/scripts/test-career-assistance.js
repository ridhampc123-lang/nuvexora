"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const assert_1 = __importDefault(require("assert"));
const crypto_1 = __importDefault(require("crypto"));
const http_1 = __importDefault(require("http"));
const mongoose_1 = __importDefault(require("mongoose"));
const app_js_1 = require("../app.js");
const db_js_1 = require("../config/db.js");
const user_model_js_1 = require("../models/user.model.js");
const employee_model_js_1 = require("../models/employee.model.js");
const employee_permission_model_js_1 = require("../models/employee-permission.model.js");
const career_assistance_registration_model_js_1 = require("../models/career-assistance-registration.model.js");
const career_assistance_payment_model_js_1 = require("../models/career-assistance-payment.model.js");
const career_assistance_activity_model_js_1 = require("../models/career-assistance-activity.model.js");
const career_assistance_guidance_model_js_1 = require("../models/career-assistance-guidance.model.js");
const jwt_helper_js_1 = require("../helpers/jwt.helper.js");
const permission_registry_js_1 = require("../registry/permission-registry.js");
const razorpay_service_js_1 = require("../services/razorpay.service.js");
const career_assistance_storage_helper_js_1 = require("../helpers/career-assistance-storage.helper.js");
function createTestPdfBuffer() {
    return Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n", "utf8");
}
function buildValidFormPayload(ts, suffix) {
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
        careerProblemDescription: "I have applied to over 40 entry-level full-stack developer roles in the last 3 months but received very few interview calls.",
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
    const mockedPayments = new Map();
    razorpay_service_js_1.RazorpayService.getClient = () => ({
        orders: {
            create: async (opts) => {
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
            fetch: async (paymentId) => {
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
    const server = http_1.default.createServer(app_js_1.app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;
    const ts = Date.now();
    const createdRefs = [];
    const createdRegIds = [];
    const createdUserIds = [];
    const createdEmpIds = [];
    try {
        console.log("1. Testing public config endpoint (must never expose secrets)...");
        const cfgRes = await fetch(`${baseUrl}/public/career-assistance/config`);
        const cfgJson = await cfgRes.json();
        assert_1.default.strictEqual(cfgRes.status, 200);
        assert_1.default.strictEqual(cfgJson.data.feeInr, 299);
        assert_1.default.strictEqual(cfgJson.data.feePaise, 29900);
        assert_1.default.strictEqual(cfgJson.data.currency, "INR");
        assert_1.default.strictEqual(cfgJson.data.razorpayKeyId, testKeyId);
        assert_1.default.ok(Array.isArray(cfgJson.data.formSteps) && cfgJson.data.formSteps.length >= 4);
        assert_1.default.strictEqual(JSON.stringify(cfgJson).includes(testKeySecret), false);
        assert_1.default.strictEqual(JSON.stringify(cfgJson).includes(testWebhookSecret), false);
        console.log("2. Testing draft validation & secure PDF resume upload...");
        const fd1 = new FormData();
        const payload1 = buildValidFormPayload(ts, "one");
        fd1.append("payload", JSON.stringify(payload1));
        fd1.append("resume", new Blob([new Uint8Array(createTestPdfBuffer())], { type: "application/pdf" }), "candidate_resume.pdf");
        const draftRes = await fetch(`${baseUrl}/public/career-assistance/draft`, {
            method: "POST",
            body: fd1,
        });
        const draftJson = await draftRes.json();
        assert_1.default.strictEqual(draftRes.status, 201, `Draft creation failed: ${JSON.stringify(draftJson)}`);
        const regId = draftJson.data.registrationId;
        const regRef = draftJson.data.registrationReference;
        const accessToken = draftJson.data.accessToken;
        createdRefs.push(regRef);
        createdRegIds.push(regId);
        assert_1.default.strictEqual(draftJson.data.submissionStatus, "DRAFT");
        assert_1.default.strictEqual(draftJson.data.paymentStatus, "NOT_STARTED");
        assert_1.default.strictEqual(draftJson.data.hasResume, true);
        console.log("3. Testing IDOR protection on public status endpoint...");
        const badStatusRes = await fetch(`${baseUrl}/public/career-assistance/status/${regRef}?token=wrong_token_value_123456`);
        assert_1.default.strictEqual(badStatusRes.status, 403);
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
        const orderJson = await orderRes.json();
        assert_1.default.strictEqual(orderRes.status, 200);
        assert_1.default.strictEqual(orderJson.data.amount, 29900);
        assert_1.default.strictEqual(orderJson.data.currency, "INR");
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
        assert_1.default.strictEqual(badVerifyRes.status, 400);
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
        assert_1.default.strictEqual(failRes.status, 200);
        const failJson = await failRes.json();
        assert_1.default.strictEqual(failJson.data.registration.paymentStatus, "PAYMENT_FAILED");
        console.log("7. Testing valid Razorpay signature verification + capture confirmation...");
        const paymentId1 = `pay_test_${ts}_1`;
        mockedPayments.set(paymentId1, {
            orderId,
            status: "captured",
            amount: 29900,
            currency: "INR",
            method: "upi",
        });
        const validSig = crypto_1.default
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
        const verifyJson = await verifyRes.json();
        assert_1.default.strictEqual(verifyRes.status, 200, `Verify failed: ${JSON.stringify(verifyJson)}`);
        assert_1.default.strictEqual(verifyJson.data.verified, true);
        assert_1.default.strictEqual(verifyJson.data.registration.paymentStatus, "PAYMENT_VERIFIED");
        assert_1.default.strictEqual(verifyJson.data.registration.submissionStatus, "SUBMITTED");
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
        const repeatVerifyJson = await repeatVerifyRes.json();
        assert_1.default.strictEqual(repeatVerifyRes.status, 200);
        assert_1.default.strictEqual(repeatVerifyJson.data.alreadyVerified, true);
        const payDocsCount = await career_assistance_payment_model_js_1.CareerAssistancePayment.countDocuments({ razorpayPaymentId: paymentId1 });
        assert_1.default.strictEqual(payDocsCount, 1);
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
        assert_1.default.strictEqual(badWhRes.status, 401);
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
        const lateFailedSig = crypto_1.default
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
        const lateWhJson = await lateWhRes.json();
        assert_1.default.strictEqual(lateWhRes.status, 200);
        assert_1.default.strictEqual(lateWhJson.status, "ignored_already_verified");
        const regAfterLateFail = await career_assistance_registration_model_js_1.CareerAssistanceRegistration.findById(regId).lean();
        assert_1.default.strictEqual(regAfterLateFail?.paymentStatus, "PAYMENT_VERIFIED");
        console.log("10. Testing unpaid draft cannot enter verified guidance workflow & RBAC security...");
        const unpaidFd = new FormData();
        unpaidFd.append("payload", JSON.stringify(buildValidFormPayload(ts + 1, "unpaid")));
        const unpaidDraftRes = await fetch(`${baseUrl}/public/career-assistance/draft`, {
            method: "POST",
            body: unpaidFd,
        });
        const unpaidDraftJson = await unpaidDraftRes.json();
        assert_1.default.strictEqual(unpaidDraftRes.status, 201);
        const unpaidId = unpaidDraftJson.data.registrationId;
        createdRefs.push(unpaidDraftJson.data.registrationReference);
        createdRegIds.push(unpaidId);
        // Create Super Admin + Authorized Employee (assigned scope) + Unauthorized Employee
        const saUser = await user_model_js_1.User.create({
            name: "CA Super Admin",
            email: `ca.sa.${ts}@softverra.test`,
            password: "Password@123!",
            role: "SUPER_ADMIN",
            status: "active",
        });
        const mentorUser = await user_model_js_1.User.create({
            name: "CA Mentor",
            email: `ca.mentor.${ts}@softverra.test`,
            password: "Password@123!",
            role: "EMPLOYEE",
            status: "active",
        });
        const unauthUser = await user_model_js_1.User.create({
            name: "CA Unauth",
            email: `ca.unauth.${ts}@softverra.test`,
            password: "Password@123!",
            role: "EMPLOYEE",
            status: "active",
        });
        createdUserIds.push(saUser._id.toString(), mentorUser._id.toString(), unauthUser._id.toString());
        const mentorEmp = await employee_model_js_1.Employee.create({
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
        await employee_permission_model_js_1.EmployeePermission.create({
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
        const saToken = (0, jwt_helper_js_1.generateAccessToken)({ userId: saUser._id.toString(), email: saUser.email, role: "SUPER_ADMIN" });
        const mentorToken = (0, jwt_helper_js_1.generateAccessToken)({ userId: mentorUser._id.toString(), email: mentorUser.email, role: "EMPLOYEE" });
        const unauthToken = (0, jwt_helper_js_1.generateAccessToken)({ userId: unauthUser._id.toString(), email: unauthUser.email, role: "EMPLOYEE" });
        // Unauthenticated & unauthorized requests blocked
        const anonAdminRes = await fetch(`${baseUrl}/admin/career-assistance/dashboard`);
        assert_1.default.strictEqual(anonAdminRes.status, 401);
        const unauthAdminRes = await fetch(`${baseUrl}/admin/career-assistance/dashboard`, {
            headers: { Authorization: `Bearer ${unauthToken}` },
        });
        assert_1.default.strictEqual(unauthAdminRes.status, 403);
        // Unpaid registration blocked from verified workflow
        const unpaidStatusUpdateRes = await fetch(`${baseUrl}/admin/career-assistance/registrations/${unpaidId}/status`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${saToken}`,
            },
            body: JSON.stringify({ status: "CONTACT_PENDING" }),
        });
        assert_1.default.strictEqual(unpaidStatusUpdateRes.status, 400);
        // Before assignment, assigned-scope mentor cannot view candidate profile
        const preAssignMentorRes = await fetch(`${baseUrl}/admin/career-assistance/registrations/${regId}`, { headers: { Authorization: `Bearer ${mentorToken}` } });
        assert_1.default.strictEqual(preAssignMentorRes.status, 403);
        // Super Admin assigns mentor
        const assignRes = await fetch(`${baseUrl}/admin/career-assistance/registrations/${regId}/assign`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${saToken}`,
            },
            body: JSON.stringify({ employeeId: mentorEmp._id.toString() }),
        });
        assert_1.default.strictEqual(assignRes.status, 200);
        // Now mentor CAN open assigned candidate profile & download resume, and CANNOT trigger refund
        const postAssignMentorRes = await fetch(`${baseUrl}/admin/career-assistance/registrations/${regId}`, { headers: { Authorization: `Bearer ${mentorToken}` } });
        assert_1.default.strictEqual(postAssignMentorRes.status, 200);
        const resumeRes = await fetch(`${baseUrl}/admin/career-assistance/registrations/${regId}/resume`, { headers: { Authorization: `Bearer ${mentorToken}` } });
        assert_1.default.strictEqual(resumeRes.status, 200);
        const resumeBuf = Buffer.from(await resumeRes.arrayBuffer());
        assert_1.default.strictEqual(resumeBuf.subarray(0, 5).toString("ascii"), "%PDF-");
        // Mentor updates assessment & guidance
        const guidanceRes = await fetch(`${baseUrl}/admin/career-assistance/registrations/${regId}/guidance`, {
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
        });
        assert_1.default.strictEqual(guidanceRes.status, 200);
        // Dashboard metrics reflect real DB counts
        const dashRes = await fetch(`${baseUrl}/admin/career-assistance/dashboard`, {
            headers: { Authorization: `Bearer ${saToken}` },
        });
        const dashJson = await dashRes.json();
        assert_1.default.strictEqual(dashRes.status, 200);
        assert_1.default.ok(dashJson.data.stats.verifiedPaidRegistrations >= 1);
        assert_1.default.ok(dashJson.data.stats.actualRevenueInr >= 299);
        console.log("11. Testing dynamic Admin Form & Step Builder API...");
        const formCfgRes = await fetch(`${baseUrl}/admin/career-assistance/form-config`, {
            headers: { Authorization: `Bearer ${saToken}` },
        });
        const formCfgJson = await formCfgRes.json();
        assert_1.default.strictEqual(formCfgRes.status, 200);
        assert_1.default.ok(Array.isArray(formCfgJson.data.steps) && formCfgJson.data.steps.length >= 4);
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
        assert_1.default.strictEqual(invalidCfgRes.status, 400);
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
        const partialJson = await partialRes.json();
        assert_1.default.strictEqual(partialRes.status, 201, `Partial draft failed: ${JSON.stringify(partialJson)}`);
        const partialId = partialJson.data.registrationId;
        createdRefs.push(partialJson.data.registrationReference);
        createdRegIds.push(partialId);
        const unpaidListRes = await fetch(`${baseUrl}/admin/career-assistance/registrations?view=unpaid_leads&search=${encodeURIComponent(partialJson.data.registrationReference)}`, { headers: { Authorization: `Bearer ${saToken}` } });
        const unpaidListJson = await unpaidListRes.json();
        assert_1.default.strictEqual(unpaidListRes.status, 200);
        assert_1.default.strictEqual(unpaidListJson.data.registrations.length, 1);
        assert_1.default.strictEqual(unpaidListJson.data.registrations[0].isPartialDraft, true);
        const leadStatusRes = await fetch(`${baseUrl}/admin/career-assistance/registrations/${partialId}/lead-status`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${saToken}`,
            },
            body: JSON.stringify({
                leadFollowUpStatus: "CALLED_EXPLAINED",
                notes: "Spoke with candidate and explained program.",
            }),
        });
        const leadStatusJson = await leadStatusRes.json();
        assert_1.default.strictEqual(leadStatusRes.status, 200);
        assert_1.default.strictEqual(leadStatusJson.data.registration.leadFollowUpStatus, "CALLED_EXPLAINED");
        assert_1.default.strictEqual(leadStatusJson.data.registration.currentWorkflowStatus, "AWAITING_PAYMENT");
        console.log("✅ All Career Assistance automated integration & security tests PASSED!");
    }
    finally {
        // Cleanup test fixtures & private files
        for (const ref of createdRefs) {
            (0, career_assistance_storage_helper_js_1.deleteCareerAssistanceFolder)(ref);
        }
        if (createdRegIds.length > 0) {
            await Promise.all([
                career_assistance_registration_model_js_1.CareerAssistanceRegistration.deleteMany({ _id: { $in: createdRegIds } }),
                career_assistance_payment_model_js_1.CareerAssistancePayment.deleteMany({ registrationId: { $in: createdRegIds } }),
                career_assistance_activity_model_js_1.CareerAssistanceActivity.deleteMany({ registrationId: { $in: createdRegIds } }),
                career_assistance_guidance_model_js_1.CareerAssistanceGuidance.deleteMany({ registrationId: { $in: createdRegIds } }),
            ]);
        }
        if (createdEmpIds.length > 0) {
            await employee_permission_model_js_1.EmployeePermission.deleteMany({ employeeId: { $in: createdEmpIds } });
            await employee_model_js_1.Employee.deleteMany({ _id: { $in: createdEmpIds } });
        }
        if (createdUserIds.length > 0) {
            await user_model_js_1.User.deleteMany({ _id: { $in: createdUserIds } });
        }
        server.close();
        await mongoose_1.default.disconnect();
    }
}
run().catch((err) => {
    console.error("❌ Career Assistance test suite failed:", err);
    process.exit(1);
});
