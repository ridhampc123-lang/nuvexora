"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.internshipOfferAdminRouter = exports.internshipOfferPublicRouter = void 0;
const express_1 = require("express");
const crypto_1 = __importDefault(require("crypto"));
const razorpay_utils_js_1 = require("razorpay/dist/utils/razorpay-utils.js");
const internship_offer_config_model_js_1 = require("../models/internship-offer-config.model.js");
const internship_offer_model_js_1 = require("../models/internship-offer.model.js");
const offer_letter_pdf_service_js_1 = require("../services/offer-letter-pdf.service.js");
const razorpay_service_js_1 = require("../services/razorpay.service.js");
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
exports.internshipOfferPublicRouter = (0, express_1.Router)();
exports.internshipOfferAdminRouter = (0, express_1.Router)();
function computeEndDate(startDate, days) {
    const end = new Date(startDate);
    end.setDate(end.getDate() + Math.max(1, days));
    return end;
}
async function generateOfferNumber() {
    const year = new Date().getFullYear();
    const count = await internship_offer_model_js_1.InternshipOffer.countDocuments();
    const seq = String(count + 1).padStart(4, "0");
    const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
    return `NVX-OFR-${year}-${seq}-${rand}`;
}
// --- PUBLIC ROUTES (accessed via direct shareable link) ---
exports.internshipOfferPublicRouter.get("/config", async (_req, res) => {
    try {
        const config = await (0, internship_offer_config_model_js_1.getOrCreateInternshipOfferConfig)();
        return res.json({
            success: true,
            data: {
                courses: config.courses,
                durations: config.durations.filter((d) => d.isActive),
                timeSlots: config.timeSlots.filter((s) => s.isActive),
                allowOnline: config.allowOnline,
                allowOffline: config.allowOffline,
                officeAddress: config.officeAddress,
                organizationName: config.organizationName,
                isAcceptingApplications: config.isAcceptingApplications,
            },
        });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message || "Failed to load offer config" });
    }
});
exports.internshipOfferPublicRouter.post("/apply", async (req, res) => {
    try {
        const { studentName, email, phone, collegeName, semester, fieldOfStudy, courseName, durationDays, mode, showModeOnLetter, timeSlot, startDate, } = req.body || {};
        if (!studentName || !email || !phone || !collegeName || !semester || !fieldOfStudy || !courseName || !durationDays || !mode || !timeSlot) {
            return res.status(400).json({
                success: false,
                message: "Please fill all required fields: name, email, phone, college, semester, field, course, duration, mode, and time slot.",
            });
        }
        const config = await (0, internship_offer_config_model_js_1.getOrCreateInternshipOfferConfig)();
        if (!config.isAcceptingApplications) {
            return res.status(403).json({
                success: false,
                message: "Internship applications are currently paused by the administrator.",
            });
        }
        const matchedDuration = config.durations.find((d) => d.isActive && Number(d.days) === Number(durationDays));
        if (!matchedDuration) {
            return res.status(400).json({
                success: false,
                message: "Selected internship duration is not available.",
            });
        }
        if (mode !== "online" && mode !== "offline") {
            return res.status(400).json({ success: false, message: "Invalid internship mode." });
        }
        const parsedStart = startDate ? new Date(startDate) : new Date();
        if (Number.isNaN(parsedStart.getTime())) {
            return res.status(400).json({ success: false, message: "Invalid joining date." });
        }
        const computedEnd = computeEndDate(parsedStart, matchedDuration.days);
        const offerNumber = await generateOfferNumber();
        const downloadToken = crypto_1.default.randomBytes(24).toString("hex");
        const isFree = matchedDuration.priceInr === 0;
        const offer = await internship_offer_model_js_1.InternshipOffer.create({
            offerNumber,
            studentName: String(studentName).trim(),
            email: String(email).trim().toLowerCase(),
            phone: String(phone).trim(),
            collegeName: String(collegeName).trim(),
            semester: String(semester).trim(),
            fieldOfStudy: String(fieldOfStudy).trim(),
            courseName: String(courseName).trim(),
            durationLabel: matchedDuration.label,
            durationDays: matchedDuration.days,
            mode,
            timeSlot: String(timeSlot).trim(),
            showModeOnLetter: typeof showModeOnLetter === "boolean"
                ? showModeOnLetter
                : config.showModeOnLetter !== false,
            startDate: parsedStart,
            endDate: computedEnd,
            amountInr: matchedDuration.priceInr,
            paymentStatus: isFree ? "free" : "pending",
            status: isFree ? "issued" : "pending",
            downloadToken,
            issuedAt: new Date(),
        });
        const rzpConfig = razorpay_service_js_1.RazorpayService.getPublicConfig();
        return res.status(201).json({
            success: true,
            message: isFree
                ? "Enrollment confirmed and Offer Letter issued!"
                : "Registration saved. Please complete fee payment to unlock your Offer Letter.",
            data: offer,
            razorpayConfigured: rzpConfig.configured,
            razorpayKeyId: rzpConfig.keyId,
        });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message || "Failed to submit internship application" });
    }
});
// Create Razorpay order for pending paid offer letter
exports.internshipOfferPublicRouter.post("/:offerNumber/razorpay/order", async (req, res) => {
    try {
        const token = String(req.body?.token || "");
        const offer = await internship_offer_model_js_1.InternshipOffer.findOne({
            offerNumber: String(req.params.offerNumber).toUpperCase(),
        });
        if (!offer) {
            return res.status(404).json({ success: false, message: "Enrollment record not found." });
        }
        if (!token || token !== offer.downloadToken) {
            return res.status(403).json({ success: false, message: "Invalid access token." });
        }
        if (offer.paymentStatus === "paid" || offer.paymentStatus === "free") {
            return res.status(400).json({ success: false, message: "Fee is already settled." });
        }
        const rzp = razorpay_service_js_1.RazorpayService.getClient();
        const { keyId } = razorpay_service_js_1.RazorpayService.getCredentials();
        const order = await rzp.orders.create({
            amount: Math.round(offer.amountInr * 100),
            currency: "INR",
            receipt: offer.offerNumber,
            notes: {
                offerNumber: offer.offerNumber,
                studentEmail: offer.email,
            },
        });
        offer.razorpayOrderId = order.id;
        await offer.save();
        return res.json({
            success: true,
            data: {
                orderId: order.id,
                amount: order.amount,
                currency: order.currency,
                keyId,
            },
        });
    }
    catch (error) {
        return res.status(error?.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to create payment order",
        });
    }
});
// Verify Razorpay signature and unlock Offer Letter
exports.internshipOfferPublicRouter.post("/:offerNumber/razorpay/verify", async (req, res) => {
    try {
        const { token, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
        const offer = await internship_offer_model_js_1.InternshipOffer.findOne({
            offerNumber: String(req.params.offerNumber).toUpperCase(),
        });
        if (!offer) {
            return res.status(404).json({ success: false, message: "Enrollment record not found." });
        }
        if (!token || token !== offer.downloadToken) {
            return res.status(403).json({ success: false, message: "Invalid access token." });
        }
        const { keySecret } = razorpay_service_js_1.RazorpayService.getCredentials();
        const valid = (0, razorpay_utils_js_1.validatePaymentVerification)({ order_id: String(razorpay_order_id), payment_id: String(razorpay_payment_id) }, String(razorpay_signature), keySecret);
        if (!valid) {
            return res.status(400).json({ success: false, message: "Invalid payment signature." });
        }
        offer.paymentStatus = "paid";
        offer.status = "issued";
        offer.razorpayPaymentId = String(razorpay_payment_id);
        offer.issuedAt = new Date();
        await offer.save();
        return res.json({
            success: true,
            message: "Payment verified! Your Offer & Joining Letter is now unlocked.",
            data: offer,
        });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message || "Payment verification failed" });
    }
});
exports.internshipOfferPublicRouter.get("/:offerNumber/pdf", async (req, res) => {
    try {
        const token = String(req.query.token || "");
        const offer = await internship_offer_model_js_1.InternshipOffer.findOne({
            offerNumber: String(req.params.offerNumber).toUpperCase(),
        });
        if (!offer) {
            return res.status(404).json({ success: false, message: "Offer letter not found." });
        }
        if (!token || token !== offer.downloadToken) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized: valid access token is required to download this document.",
            });
        }
        if (offer.amountInr > 0 && offer.paymentStatus !== "paid") {
            return res.status(403).json({
                success: false,
                message: "Payment required: Offer Letter can only be generated after successful fee payment.",
            });
        }
        const config = await (0, internship_offer_config_model_js_1.getOrCreateInternshipOfferConfig)();
        const pdf = await offer_letter_pdf_service_js_1.OfferLetterPdfService.generatePdfBuffer({
            offerNumber: offer.offerNumber,
            studentName: offer.studentName,
            email: offer.email,
            phone: offer.phone,
            collegeName: offer.collegeName,
            semester: offer.semester,
            fieldOfStudy: offer.fieldOfStudy,
            courseName: offer.courseName,
            durationLabel: offer.durationLabel,
            durationDays: offer.durationDays,
            mode: offer.mode,
            showModeOnLetter: offer.showModeOnLetter !== false && config.showModeOnLetter !== false,
            timeSlot: offer.timeSlot,
            startDate: offer.startDate,
            endDate: offer.endDate,
            amountInr: offer.amountInr,
            paymentStatus: offer.paymentStatus,
            officeAddress: config.officeAddress,
            signatoryName: config.signatoryName,
            signatoryTitle: config.signatoryTitle,
            organizationName: config.organizationName,
            issuedAt: offer.issuedAt || offer.createdAt,
        });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${offer.offerNumber}.pdf"`);
        return res.send(pdf);
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message || "Failed to generate offer letter PDF" });
    }
});
// --- ADMIN ROUTES (auth middleware already applied by parent admin router) ---
exports.internshipOfferAdminRouter.get("/config", (0, auth_middleware_js_1.requirePermission)("offer_letters.view", "offer_letters.config", "certificates.view", "certificates.config"), async (_req, res) => {
    try {
        const config = await (0, internship_offer_config_model_js_1.getOrCreateInternshipOfferConfig)();
        return res.json({ success: true, data: config });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message || "Failed to fetch config" });
    }
});
exports.internshipOfferAdminRouter.put("/config", (0, auth_middleware_js_1.requirePermission)("offer_letters.config", "certificates.config"), async (req, res) => {
    try {
        const config = await (0, internship_offer_config_model_js_1.getOrCreateInternshipOfferConfig)();
        const { courses, durations, timeSlots, allowOnline, allowOffline, officeAddress, signatoryName, signatoryTitle, organizationName, isAcceptingApplications, } = req.body || {};
        if (Array.isArray(courses))
            config.courses = courses.filter((c) => String(c).trim());
        if (Array.isArray(durations))
            config.durations = durations;
        if (Array.isArray(timeSlots))
            config.timeSlots = timeSlots;
        if (typeof allowOnline === "boolean")
            config.allowOnline = allowOnline;
        if (typeof allowOffline === "boolean")
            config.allowOffline = allowOffline;
        if (typeof req.body?.showModeOnLetter === "boolean") {
            config.showModeOnLetter = req.body.showModeOnLetter;
        }
        if (typeof officeAddress === "string")
            config.officeAddress = officeAddress.trim();
        if (typeof signatoryName === "string")
            config.signatoryName = signatoryName.trim();
        if (typeof signatoryTitle === "string")
            config.signatoryTitle = signatoryTitle.trim();
        if (typeof organizationName === "string")
            config.organizationName = organizationName.trim();
        if (typeof isAcceptingApplications === "boolean") {
            config.isAcceptingApplications = isAcceptingApplications;
        }
        config.updatedBy = req.user?.userId;
        await config.save();
        return res.json({ success: true, message: "Internship offer configuration saved.", data: config });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message || "Failed to update config" });
    }
});
exports.internshipOfferAdminRouter.get("/", (0, auth_middleware_js_1.requirePermission)("offer_letters.view", "certificates.view"), async (req, res) => {
    try {
        const search = String(req.query.search || "").trim();
        const status = String(req.query.status || "").trim();
        const query = {};
        if (status)
            query.status = status;
        if (search) {
            query.$or = [
                { studentName: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } },
                { phone: { $regex: search, $options: "i" } },
                { collegeName: { $regex: search, $options: "i" } },
                { fieldOfStudy: { $regex: search, $options: "i" } },
                { offerNumber: { $regex: search, $options: "i" } },
                { courseName: { $regex: search, $options: "i" } },
            ];
        }
        const offers = await internship_offer_model_js_1.InternshipOffer.find(query).sort({ createdAt: -1 }).lean();
        return res.json({ success: true, data: offers });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message || "Failed to list offer letters" });
    }
});
exports.internshipOfferAdminRouter.post("/", (0, auth_middleware_js_1.requirePermission)("offer_letters.edit", "offer_letters.config", "certificates.edit", "certificates.config"), async (req, res) => {
    try {
        const { studentName, email, phone, collegeName, semester, fieldOfStudy, courseName, durationLabel, durationDays, mode, showModeOnLetter, timeSlot, startDate, endDate, amountInr, paymentStatus, notes, } = req.body || {};
        if (!studentName ||
            !email ||
            !phone ||
            !collegeName ||
            !semester ||
            !fieldOfStudy ||
            !courseName ||
            !durationDays ||
            !timeSlot) {
            return res.status(400).json({
                success: false,
                message: "Please fill all required student, college, semester, field, course, duration, and time slot details.",
            });
        }
        const parsedStart = startDate ? new Date(startDate) : new Date();
        const daysNum = Math.max(1, Number(durationDays));
        const parsedEnd = endDate ? new Date(endDate) : computeEndDate(parsedStart, daysNum);
        const feeNum = Math.max(0, Number(amountInr ?? 0));
        const offerNumber = await generateOfferNumber();
        const resolvedPayStatus = paymentStatus || (feeNum === 0 ? "free" : "pending");
        const isSettled = resolvedPayStatus === "paid" || resolvedPayStatus === "free";
        const offer = await internship_offer_model_js_1.InternshipOffer.create({
            offerNumber,
            studentName: String(studentName).trim(),
            email: String(email).trim().toLowerCase(),
            phone: String(phone).trim(),
            collegeName: String(collegeName).trim(),
            semester: String(semester).trim(),
            fieldOfStudy: String(fieldOfStudy).trim(),
            courseName: String(courseName).trim(),
            durationLabel: String(durationLabel || `${daysNum} Days Internship`).trim(),
            durationDays: daysNum,
            mode: mode === "offline" ? "offline" : "online",
            showModeOnLetter: typeof showModeOnLetter === "boolean" ? showModeOnLetter : true,
            timeSlot: String(timeSlot).trim(),
            startDate: parsedStart,
            endDate: parsedEnd,
            amountInr: feeNum,
            paymentStatus: resolvedPayStatus,
            status: isSettled ? "issued" : "pending",
            downloadToken: crypto_1.default.randomBytes(24).toString("hex"),
            notes: typeof notes === "string" ? notes.trim() : "",
            issuedAt: new Date(),
        });
        return res.status(201).json({
            success: true,
            message: `Offer Letter ${offer.offerNumber} created!`,
            data: offer,
        });
    }
    catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to create offer letter",
        });
    }
});
exports.internshipOfferAdminRouter.patch("/:id", (0, auth_middleware_js_1.requirePermission)("offer_letters.edit", "offer_letters.config", "certificates.edit", "certificates.config"), async (req, res) => {
    try {
        const offer = await internship_offer_model_js_1.InternshipOffer.findById(req.params.id);
        if (!offer) {
            return res.status(404).json({ success: false, message: "Offer letter not found." });
        }
        const { status, paymentStatus, startDate, endDate, timeSlot, mode, showModeOnLetter, notes } = req.body || {};
        if (status)
            offer.status = status;
        if (typeof showModeOnLetter === "boolean")
            offer.showModeOnLetter = showModeOnLetter;
        if (paymentStatus) {
            offer.paymentStatus = paymentStatus;
            if ((paymentStatus === "paid" || paymentStatus === "free") && offer.status === "pending") {
                offer.status = "issued";
                offer.issuedAt = new Date();
            }
        }
        if (timeSlot)
            offer.timeSlot = String(timeSlot).trim();
        if (mode === "online" || mode === "offline")
            offer.mode = mode;
        if (typeof notes === "string")
            offer.notes = notes;
        if (startDate) {
            const s = new Date(startDate);
            if (!Number.isNaN(s.getTime())) {
                offer.startDate = s;
                if (!endDate) {
                    offer.endDate = computeEndDate(s, offer.durationDays);
                }
            }
        }
        if (endDate) {
            const e = new Date(endDate);
            if (!Number.isNaN(e.getTime())) {
                offer.endDate = e;
            }
        }
        await offer.save();
        return res.json({ success: true, message: "Offer letter updated.", data: offer });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message || "Failed to update offer letter" });
    }
});
exports.internshipOfferAdminRouter.get("/:id/pdf", (0, auth_middleware_js_1.requirePermission)("offer_letters.view", "certificates.view"), async (req, res) => {
    try {
        const offer = await internship_offer_model_js_1.InternshipOffer.findById(req.params.id);
        if (!offer) {
            return res.status(404).json({ success: false, message: "Offer letter not found." });
        }
        if (offer.amountInr > 0 && offer.paymentStatus !== "paid") {
            return res.status(400).json({
                success: false,
                message: "Payment is still pending. Mark payment as Paid before generating the Offer Letter PDF.",
            });
        }
        const config = await (0, internship_offer_config_model_js_1.getOrCreateInternshipOfferConfig)();
        const pdf = await offer_letter_pdf_service_js_1.OfferLetterPdfService.generatePdfBuffer({
            offerNumber: offer.offerNumber,
            studentName: offer.studentName,
            email: offer.email,
            phone: offer.phone,
            collegeName: offer.collegeName,
            semester: offer.semester,
            fieldOfStudy: offer.fieldOfStudy,
            courseName: offer.courseName,
            durationLabel: offer.durationLabel,
            durationDays: offer.durationDays,
            mode: offer.mode,
            showModeOnLetter: offer.showModeOnLetter !== false && config.showModeOnLetter !== false,
            timeSlot: offer.timeSlot,
            startDate: offer.startDate,
            endDate: offer.endDate,
            amountInr: offer.amountInr,
            paymentStatus: offer.paymentStatus,
            officeAddress: config.officeAddress,
            signatoryName: config.signatoryName,
            signatoryTitle: config.signatoryTitle,
            organizationName: config.organizationName,
            issuedAt: offer.issuedAt || offer.createdAt,
        });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${offer.offerNumber}.pdf"`);
        return res.send(pdf);
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message || "Failed to generate PDF" });
    }
});
exports.internshipOfferAdminRouter.delete("/:id", (0, auth_middleware_js_1.requirePermission)("offer_letters.config", "certificates.config"), async (req, res) => {
    try {
        await internship_offer_model_js_1.InternshipOffer.findByIdAndDelete(req.params.id);
        return res.json({ success: true, message: "Offer letter deleted." });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: error.message || "Failed to delete offer letter" });
    }
});
