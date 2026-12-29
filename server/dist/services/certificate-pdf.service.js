"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CertificatePdfService = void 0;
const pdfkit_1 = __importDefault(require("pdfkit"));
const qrcode_1 = __importDefault(require("qrcode"));
class CertificatePdfService {
    static async generateQrDataUrl(verificationUrl) {
        return qrcode_1.default.toDataURL(verificationUrl, {
            errorCorrectionLevel: "M",
            margin: 1,
            width: 220,
            color: {
                dark: "#0F172A",
                light: "#FFFFFF",
            },
        });
    }
    static async generateQrBuffer(verificationUrl) {
        return qrcode_1.default.toBuffer(verificationUrl, {
            errorCorrectionLevel: "M",
            margin: 1,
            width: 220,
            color: {
                dark: "#0F172A",
                light: "#FFFFFF",
            },
        });
    }
    /**
     * Generates a print-ready A4 Landscape corporate certificate PDF buffer.
     */
    static async renderCertificatePdf(input) {
        const qrCodeDataUrl = await this.generateQrDataUrl(input.verificationUrl);
        const qrBuffer = input.showQrCode ? await this.generateQrBuffer(input.verificationUrl) : null;
        const pdfBuffer = await new Promise((resolve, reject) => {
            const doc = new pdfkit_1.default({
                size: "A4",
                layout: "landscape",
                margin: 0,
                info: {
                    Title: `${input.certificateNumber} - ${input.recipientName}`,
                    Author: input.organizationName,
                    Subject: `${input.categoryName} - ${input.courseName}`,
                    Keywords: "Nuvexora Technologies, Certificate, Verified",
                },
            });
            const chunks = [];
            doc.on("data", (chunk) => chunks.push(chunk));
            doc.on("end", () => resolve(Buffer.concat(chunks)));
            doc.on("error", reject);
            const pageW = doc.page.width; // 841.89
            const pageH = doc.page.height; // 595.28
            const primary = input.primaryColor || "#0F172A";
            const accent = input.accentColor || "#1D4ED8";
            // Clean light paper background
            doc.rect(0, 0, pageW, pageH).fill("#FFFFFF");
            // Subtle corner geometric accents
            doc.save();
            doc.rect(0, 0, pageW, 12).fill(primary);
            doc.rect(0, pageH - 12, pageW, 12).fill(primary);
            doc.rect(0, 12, 10, pageH - 24).fill(accent);
            doc.rect(pageW - 10, 12, 10, pageH - 24).fill(accent);
            doc.restore();
            // Outer & inner corporate borders
            doc.lineWidth(1.5).strokeColor("#CBD5E1").rect(28, 28, pageW - 56, pageH - 56).stroke();
            doc.lineWidth(0.75).strokeColor(accent).rect(36, 36, pageW - 72, pageH - 72).stroke();
            // Brand header: Vector Nuvexora Emblem + Wordmark
            const emblemX = 64;
            const emblemY = 58;
            doc.save();
            doc.roundedRect(emblemX, emblemY, 36, 36, 8).fill(primary);
            doc
                .fillColor("#FFFFFF")
                .font("Helvetica-Bold")
                .fontSize(20)
                .text("N", emblemX, emblemY + 8, { width: 36, align: "center" });
            doc.restore();
            doc
                .fillColor(primary)
                .font("Helvetica-Bold")
                .fontSize(15)
                .text(input.organizationName.toUpperCase(), emblemX + 46, emblemY + 4, {
                characterSpacing: 1.5,
            });
            doc
                .fillColor("#64748B")
                .font("Helvetica")
                .fontSize(9)
                .text("ENTERPRISE TECHNOLOGY & TRAINING DIVISION", emblemX + 46, emblemY + 23, {
                characterSpacing: 0.8,
            });
            // Top-right Certificate ID pill
            doc
                .roundedRect(pageW - 260, emblemY + 2, 196, 28, 6)
                .fill("#F1F5F9")
                .strokeColor("#CBD5E1");
            doc
                .fillColor("#334155")
                .font("Helvetica-Bold")
                .fontSize(9)
                .text(`ID: ${input.certificateNumber}`, pageW - 255, emblemY + 11, {
                width: 186,
                align: "center",
            });
            // Main Title
            doc
                .fillColor(primary)
                .font("Helvetica-Bold")
                .fontSize(34)
                .text(input.headerTitle.toUpperCase(), 60, 128, {
                width: pageW - 120,
                align: "center",
                characterSpacing: 4,
            });
            doc
                .fillColor(accent)
                .font("Helvetica-Bold")
                .fontSize(12)
                .text(input.subtitle.toUpperCase(), 60, 170, {
                width: pageW - 120,
                align: "center",
                characterSpacing: 2,
            });
            // Divider line
            doc
                .moveTo(pageW / 2 - 90, 194)
                .lineTo(pageW / 2 + 90, 194)
                .lineWidth(2)
                .strokeColor(accent)
                .stroke();
            // Presentation line
            doc
                .fillColor("#475569")
                .font("Helvetica")
                .fontSize(12)
                .text("THIS CERTIFICATE IS PROUDLY PRESENTED TO", 60, 212, {
                width: pageW - 120,
                align: "center",
                characterSpacing: 1.2,
            });
            // Recipient Name
            doc
                .fillColor(primary)
                .font("Helvetica-Bold")
                .fontSize(32)
                .text(input.recipientName, 60, 238, {
                width: pageW - 120,
                align: "center",
            });
            // Underline beneath recipient name
            doc
                .moveTo(pageW / 2 - 170, 280)
                .lineTo(pageW / 2 + 170, 280)
                .lineWidth(0.75)
                .strokeColor("#CBD5E1")
                .stroke();
            // Course & Category description
            const durationSegment = input.showDuration && input.durationLabel ? ` (${input.durationLabel})` : "";
            const primaryDesc = `for successfully fulfilling the requirements of ${input.courseName}${durationSegment} under the ${input.categoryName} program at ${input.organizationName}.`;
            doc
                .fillColor("#334155")
                .font("Helvetica")
                .fontSize(12.5)
                .text(primaryDesc, 95, 296, {
                width: pageW - 190,
                align: "center",
                lineGap: 4,
            });
            if (input.achievementDetails && input.achievementDetails.trim().length > 0) {
                const trimmedDetails = input.achievementDetails.trim().length > 220
                    ? `${input.achievementDetails.trim().slice(0, 217)}...`
                    : input.achievementDetails.trim();
                doc
                    .fillColor("#64748B")
                    .font("Helvetica-Oblique")
                    .fontSize(10.5)
                    .text(trimmedDetails, 110, 342, {
                    width: pageW - 220,
                    align: "center",
                    lineGap: 3,
                });
            }
            // Bottom Signature, Seal, Date, and QR Block
            const footerY = 415;
            // Left: Issue Date & Validity
            const formattedIssueDate = input.issueDate.toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
            });
            doc
                .fillColor(primary)
                .font("Helvetica-Bold")
                .fontSize(11)
                .text(formattedIssueDate, 64, footerY + 26, { width: 190, align: "center" });
            doc
                .moveTo(74, footerY + 44)
                .lineTo(244, footerY + 44)
                .lineWidth(0.75)
                .strokeColor("#94A3B8")
                .stroke();
            doc
                .fillColor("#64748B")
                .font("Helvetica-Bold")
                .fontSize(8.5)
                .text("DATE OF ISSUE", 64, footerY + 50, { width: 190, align: "center" });
            if (input.expiryDate) {
                const formattedExpiry = input.expiryDate.toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                });
                doc
                    .fillColor("#64748B")
                    .font("Helvetica")
                    .fontSize(8)
                    .text(`Valid Until: ${formattedExpiry}`, 64, footerY + 64, {
                    width: 190,
                    align: "center",
                });
            }
            // Center: Authorized Signatory
            const sigX = pageW / 2 - 110;
            doc
                .fillColor(primary)
                .font("Helvetica-BoldOblique")
                .fontSize(15)
                .text(input.signatoryName, sigX, footerY + 20, { width: 220, align: "center" });
            doc
                .moveTo(sigX + 10, footerY + 44)
                .lineTo(sigX + 210, footerY + 44)
                .lineWidth(0.75)
                .strokeColor("#94A3B8")
                .stroke();
            doc
                .fillColor("#0F172A")
                .font("Helvetica-Bold")
                .fontSize(9)
                .text(input.signatoryName, sigX, footerY + 50, { width: 220, align: "center" });
            doc
                .fillColor("#64748B")
                .font("Helvetica")
                .fontSize(8)
                .text(input.signatoryTitle, sigX, footerY + 62, { width: 220, align: "center" });
            // Right: QR Code + Verification URL
            if (qrBuffer) {
                const qrSize = 78;
                const qrX = pageW - 148;
                const qrY = footerY - 2;
                doc.rect(qrX - 4, qrY - 4, qrSize + 8, qrSize + 8).fill("#FFFFFF").strokeColor("#CBD5E1").stroke();
                doc.image(qrBuffer, qrX, qrY, { width: qrSize, height: qrSize });
                doc
                    .fillColor("#64748B")
                    .font("Helvetica-Bold")
                    .fontSize(7.5)
                    .text("SCAN TO VERIFY", qrX - 12, qrY + qrSize + 8, {
                    width: qrSize + 24,
                    align: "center",
                });
            }
            // Bottom verification footer text
            doc
                .fillColor("#64748B")
                .font("Helvetica")
                .fontSize(8)
                .text(`${input.footerText}  |  Verification URL: ${input.verificationUrl}`, 50, pageH - 42, {
                width: pageW - 100,
                align: "center",
            });
            doc.end();
        });
        return { pdfBuffer, qrCodeDataUrl };
    }
}
exports.CertificatePdfService = CertificatePdfService;
