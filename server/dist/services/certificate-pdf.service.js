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
            width: 240,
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
            width: 240,
            color: {
                dark: "#0F172A",
                light: "#FFFFFF",
            },
        });
    }
    static formatDate(d) {
        return new Date(d).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
        });
    }
    static formatShortDate(d) {
        return new Date(d).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
        });
    }
    /**
     * Draws truly centered text in PDFKit even when characterSpacing > 0
     * (PDFKit's built-in align:"center" leaves trailing spacing on the right).
     */
    static drawCenteredText(doc, text, centerX, y, options) {
        doc.font(options.font).fontSize(options.fontSize).fillColor(options.color);
        const cs = options.characterSpacing || 0;
        const rawW = doc.widthOfString(text, { characterSpacing: cs });
        const visualW = Math.max(0, rawW - cs);
        if (options.maxWidth && visualW > options.maxWidth) {
            doc.text(text, centerX - options.maxWidth / 2, y, {
                width: options.maxWidth,
                align: "center",
                characterSpacing: 0,
                lineGap: 2,
            });
            return doc.heightOfString(text, {
                width: options.maxWidth,
                align: "center",
                lineGap: 2,
            });
        }
        doc.text(text, centerX - visualW / 2, y, {
            characterSpacing: cs,
            lineBreak: false,
        });
        return doc.currentLineHeight();
    }
    /**
     * Generates a print-ready, perfectly aligned A4 Landscape corporate certificate PDF buffer.
     */
    static async renderCertificatePdf(input) {
        const qrCodeDataUrl = await this.generateQrDataUrl(input.verificationUrl);
        const qrBuffer = input.showQrCode ? await this.generateQrBuffer(input.verificationUrl) : null;
        const pdfBuffer = await new Promise((resolve, reject) => {
            const doc = new pdfkit_1.default({
                size: "A4",
                layout: "landscape",
                margin: 0,
                autoFirstPage: true,
                info: {
                    Title: `${input.certificateNumber} - ${input.recipientName}`,
                    Author: input.organizationName,
                    Subject: `${input.categoryName} - ${input.courseName}`,
                    Keywords: "Softverra Technologies, Certificate, Verified",
                },
            });
            const chunks = [];
            doc.on("data", (chunk) => chunks.push(chunk));
            doc.on("end", () => resolve(Buffer.concat(chunks)));
            doc.on("error", reject);
            const pageW = doc.page.width; // 841.89
            const pageH = doc.page.height; // 595.28
            const centerX = pageW / 2;
            const primary = input.primaryColor || "#0F172A";
            const accent = input.accentColor || "#1D4ED8";
            const orgName = (input.organizationName || "Softverra Technologies").trim();
            const displayCourseName = input.courseName && input.courseName.trim().length > 0
                ? input.courseName.trim()
                : input.categoryName;
            // 1. Clean white canvas
            doc.rect(0, 0, pageW, pageH).fill("#FFFFFF");
            // Subtle inner ivory tint for corporate premium feel
            doc.rect(36, 36, pageW - 72, pageH - 72).fill("#FCFDFF");
            // 2. Outer Frame Accent Bars
            doc.rect(0, 0, pageW, 12).fill(primary);
            doc.rect(0, pageH - 12, pageW, 12).fill(primary);
            doc.rect(0, 12, 10, pageH - 24).fill(accent);
            doc.rect(pageW - 10, 12, 10, pageH - 24).fill(accent);
            // 3. Double Corporate Borders
            doc.lineWidth(1.5).strokeColor("#CBD5E1").rect(26, 26, pageW - 52, pageH - 52).stroke();
            doc.lineWidth(0.9).strokeColor(accent).rect(34, 34, pageW - 68, pageH - 68).stroke();
            // Decorative corner brackets inside the border
            const cLen = 18;
            const cPad = 42;
            doc.save().lineWidth(2).strokeColor(primary);
            // Top-left
            doc.moveTo(cPad, cPad + cLen).lineTo(cPad, cPad).lineTo(cPad + cLen, cPad).stroke();
            // Top-right
            doc.moveTo(pageW - cPad - cLen, cPad).lineTo(pageW - cPad, cPad).lineTo(pageW - cPad, cPad + cLen).stroke();
            // Bottom-left
            doc.moveTo(cPad, pageH - cPad - cLen).lineTo(cPad, pageH - cPad).lineTo(cPad + cLen, pageH - cPad).stroke();
            // Bottom-right
            doc
                .moveTo(pageW - cPad - cLen, pageH - cPad)
                .lineTo(pageW - cPad, pageH - cPad)
                .lineTo(pageW - cPad, pageH - cPad - cLen)
                .stroke();
            doc.restore();
            // Subtle background watermark crest (very light)
            doc.save();
            doc.circle(centerX, 290, 120).fillOpacity(0.025).fill(accent);
            doc
                .fillOpacity(0.03)
                .fillColor(primary)
                .font("Helvetica-Bold")
                .fontSize(120)
                .text("N", centerX - 60, 232, { width: 120, align: "center", lineBreak: false });
            doc.restore();
            // 4. Top Header Row (Brand Left | Certificate ID Pill Right)
            const headerY = 58;
            const leftX = 62;
            // Brand Emblem
            doc.roundedRect(leftX, headerY, 38, 38, 8).fill(primary);
            doc
                .fillColor("#FFFFFF")
                .font("Helvetica-Bold")
                .fontSize(21)
                .text("N", leftX, headerY + 9, { width: 38, align: "center", lineBreak: false });
            doc
                .fillColor(primary)
                .font("Helvetica-Bold")
                .fontSize(14.5)
                .text(orgName.toUpperCase(), leftX + 48, headerY + 5, {
                characterSpacing: 1.2,
                lineBreak: false,
            });
            doc
                .fillColor("#64748B")
                .font("Helvetica-Bold")
                .fontSize(7.5)
                .text("ENTERPRISE TECHNOLOGY & TRAINING DIVISION", leftX + 48, headerY + 24, {
                characterSpacing: 0.7,
                lineBreak: false,
            });
            // Top-Right Certificate ID Badge (properly filled AND stroked)
            const pillW = 216;
            const pillH = 34;
            const pillX = pageW - 62 - pillW;
            const pillY = headerY + 2;
            doc
                .roundedRect(pillX, pillY, pillW, pillH, 6)
                .lineWidth(0.9)
                .fillAndStroke("#F1F5F9", "#CBD5E1");
            doc
                .fillColor("#64748B")
                .font("Helvetica-Bold")
                .fontSize(6.5)
                .text("VERIFIED CERTIFICATE ID", pillX + 8, pillY + 6, {
                width: pillW - 16,
                align: "center",
                lineBreak: false,
            });
            doc
                .fillColor(primary)
                .font("Helvetica-Bold")
                .fontSize(9.5)
                .text(input.certificateNumber, pillX + 8, pillY + 17, {
                width: pillW - 16,
                align: "center",
                lineBreak: false,
            });
            // Subtle header separator
            doc
                .moveTo(62, 110)
                .lineTo(pageW - 62, 110)
                .lineWidth(0.6)
                .strokeColor("#E2E8F0")
                .stroke();
            // 5. Title & Subtitle (truly centered)
            const titleText = (input.headerTitle || "CERTIFICATE").toUpperCase();
            this.drawCenteredText(doc, titleText, centerX, 128, {
                font: "Helvetica-Bold",
                fontSize: 33,
                color: primary,
                characterSpacing: 4.5,
                maxWidth: pageW - 140,
            });
            const subtitleText = (input.subtitle || "OF COMPLETION & ACHIEVEMENT").toUpperCase();
            this.drawCenteredText(doc, subtitleText, centerX, 169, {
                font: "Helvetica-Bold",
                fontSize: 11,
                color: accent,
                characterSpacing: 2.2,
                maxWidth: pageW - 140,
            });
            // Accent divider with diamond dot
            doc.moveTo(centerX - 110, 192).lineTo(centerX - 12, 192).lineWidth(1.2).strokeColor(accent).stroke();
            doc.moveTo(centerX + 12, 192).lineTo(centerX + 110, 192).lineWidth(1.2).strokeColor(accent).stroke();
            doc.save();
            doc.translate(centerX, 192).rotate(45).rect(-3.5, -3.5, 7, 7).fill(accent);
            doc.restore();
            // 6. Recipient Presentation Block
            this.drawCenteredText(doc, "THIS CERTIFICATE IS PROUDLY PRESENTED TO", centerX, 206, {
                font: "Helvetica-Bold",
                fontSize: 9,
                color: "#64748B",
                characterSpacing: 1.5,
            });
            const recipientName = (input.recipientName || "").trim();
            const recipientFontSize = recipientName.length > 34 ? 22 : recipientName.length > 26 ? 26 : 31;
            this.drawCenteredText(doc, recipientName, centerX, 224, {
                font: "Helvetica-Bold",
                fontSize: recipientFontSize,
                color: primary,
                maxWidth: pageW - 160,
            });
            // Underline beneath recipient name
            doc
                .moveTo(centerX - 190, 266)
                .lineTo(centerX + 190, 266)
                .lineWidth(0.9)
                .strokeColor("#CBD5E1")
                .stroke();
            // 7. Course & Program Completion Details Block
            this.drawCenteredText(doc, "for successfully completing the program", centerX, 276, {
                font: "Helvetica",
                fontSize: 10.5,
                color: "#475569",
            });
            const courseFontSize = displayCourseName.length > 60 ? 13.5 : displayCourseName.length > 42 ? 15.5 : 17.5;
            const courseHeight = this.drawCenteredText(doc, displayCourseName, centerX, 294, {
                font: "Helvetica-Bold",
                fontSize: courseFontSize,
                color: accent,
                maxWidth: pageW - 160,
            });
            // Structured Details Strip (Category | Duration | Period)
            const detailItems = [];
            if (input.categoryName) {
                detailItems.push({ label: "CATEGORY", value: input.categoryName });
            }
            if (input.showDuration && input.durationLabel) {
                detailItems.push({ label: "DURATION", value: input.durationLabel });
            }
            if (input.relevantStartDate && input.relevantEndDate) {
                detailItems.push({
                    label: "PROGRAM PERIOD",
                    value: `${this.formatShortDate(input.relevantStartDate)} to ${this.formatShortDate(input.relevantEndDate)}`,
                });
            }
            const detailsBoxY = Math.min(340, 300 + courseHeight);
            const detailsBoxW = Math.min(680, pageW - 160);
            const detailsBoxH = 40;
            const detailsBoxX = centerX - detailsBoxW / 2;
            if (detailItems.length > 0) {
                doc
                    .roundedRect(detailsBoxX, detailsBoxY, detailsBoxW, detailsBoxH, 6)
                    .lineWidth(0.75)
                    .fillAndStroke("#F8FAFC", "#E2E8F0");
                const colW = detailsBoxW / detailItems.length;
                detailItems.forEach((item, idx) => {
                    const colX = detailsBoxX + idx * colW;
                    if (idx > 0) {
                        doc
                            .moveTo(colX, detailsBoxY + 8)
                            .lineTo(colX, detailsBoxY + detailsBoxH - 8)
                            .lineWidth(0.6)
                            .strokeColor("#CBD5E1")
                            .stroke();
                    }
                    doc
                        .fillColor("#64748B")
                        .font("Helvetica-Bold")
                        .fontSize(6.5)
                        .text(item.label, colX + 6, detailsBoxY + 8, {
                        width: colW - 12,
                        align: "center",
                        lineBreak: false,
                    });
                    doc
                        .fillColor(primary)
                        .font("Helvetica-Bold")
                        .fontSize(9.5)
                        .text(item.value, colX + 6, detailsBoxY + 20, {
                        width: colW - 12,
                        align: "center",
                        ellipsis: true,
                        lineBreak: false,
                    });
                });
            }
            // Achievement / Distinction details (clamped cleanly above footer)
            if (input.achievementDetails && input.achievementDetails.trim().length > 0) {
                const cleanDetails = input.achievementDetails.trim().replace(/\s+/g, " ");
                const maxLen = 190;
                const trimmedDetails = cleanDetails.length > maxLen ? `${cleanDetails.slice(0, maxLen - 3)}...` : cleanDetails;
                const achY = detailsBoxY + detailsBoxH + 10;
                if (achY < 408) {
                    doc
                        .fillColor("#64748B")
                        .font("Helvetica-Oblique")
                        .fontSize(9)
                        .text(trimmedDetails, 110, achY, {
                        width: pageW - 220,
                        align: "center",
                        lineGap: 1.5,
                    });
                }
            }
            // 8. Strictly Aligned 3-Column Footer Block
            const footerTopY = 432;
            const sigLineY = footerTopY + 46;
            // Subtle divider above footer? No, keep whitespace clean!
            // LEFT COLUMN: Issue Date & Validity
            const leftColX = 66;
            const leftColW = 200;
            const formattedIssueDate = this.formatDate(input.issueDate);
            doc
                .fillColor(primary)
                .font("Helvetica-Bold")
                .fontSize(11)
                .text(formattedIssueDate, leftColX, sigLineY - 20, {
                width: leftColW,
                align: "center",
                lineBreak: false,
            });
            doc
                .moveTo(leftColX + 12, sigLineY)
                .lineTo(leftColX + leftColW - 12, sigLineY)
                .lineWidth(0.9)
                .strokeColor("#94A3B8")
                .stroke();
            doc
                .fillColor("#475569")
                .font("Helvetica-Bold")
                .fontSize(8)
                .text("DATE OF ISSUE", leftColX, sigLineY + 7, {
                width: leftColW,
                align: "center",
                lineBreak: false,
            });
            doc
                .fillColor("#64748B")
                .font("Helvetica")
                .fontSize(7.5)
                .text(input.expiryDate
                ? `Valid Until: ${this.formatShortDate(input.expiryDate)}`
                : "Validity: Lifetime", leftColX, sigLineY + 20, {
                width: leftColW,
                align: "center",
                lineBreak: false,
            });
            // CENTER COLUMN: Authorized Signatory + Verified Seal
            const midColW = 240;
            const midColX = centerX - midColW / 2;
            // Official mini seal badge above signatory
            const sealY = footerTopY - 2;
            doc.save();
            doc.circle(centerX, sealY, 16).lineWidth(1.2).fillAndStroke("#EFF6FF", accent);
            doc.circle(centerX, sealY, 12.5).lineWidth(0.6).strokeColor(accent).stroke();
            doc
                .fillColor(accent)
                .font("Helvetica-Bold")
                .fontSize(5.5)
                .text("VERIFIED", centerX - 15, sealY - 2.5, {
                width: 30,
                align: "center",
                lineBreak: false,
            });
            doc.restore();
            doc
                .fillColor(primary)
                .font("Helvetica-BoldOblique")
                .fontSize(14.5)
                .text(input.signatoryName, midColX, sigLineY - 22, {
                width: midColW,
                align: "center",
                lineBreak: false,
            });
            doc
                .moveTo(midColX + 12, sigLineY)
                .lineTo(midColX + midColW - 12, sigLineY)
                .lineWidth(0.9)
                .strokeColor("#94A3B8")
                .stroke();
            doc
                .fillColor(primary)
                .font("Helvetica-Bold")
                .fontSize(8.5)
                .text(input.signatoryName, midColX, sigLineY + 7, {
                width: midColW,
                align: "center",
                lineBreak: false,
            });
            doc
                .fillColor("#64748B")
                .font("Helvetica")
                .fontSize(7.5)
                .text(input.signatoryTitle, midColX, sigLineY + 19, {
                width: midColW,
                align: "center",
                lineBreak: false,
            });
            doc
                .fillColor("#94A3B8")
                .font("Helvetica-Bold")
                .fontSize(6.5)
                .text(orgName.toUpperCase(), midColX, sigLineY + 30, {
                width: midColW,
                align: "center",
                lineBreak: false,
            });
            // RIGHT COLUMN: QR Code Verification Box
            if (qrBuffer) {
                const qrSize = 72;
                const qrBoxPad = 5;
                const qrBoxSize = qrSize + qrBoxPad * 2;
                const qrBoxX = pageW - 66 - qrBoxSize - 24;
                const qrBoxY = footerTopY - 8;
                doc
                    .roundedRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 5)
                    .lineWidth(0.9)
                    .fillAndStroke("#FFFFFF", "#CBD5E1");
                doc.image(qrBuffer, qrBoxX + qrBoxPad, qrBoxY + qrBoxPad, {
                    width: qrSize,
                    height: qrSize,
                });
                doc
                    .fillColor(primary)
                    .font("Helvetica-Bold")
                    .fontSize(7)
                    .text("SCAN TO VERIFY", qrBoxX - 10, qrBoxY + qrBoxSize + 6, {
                    width: qrBoxSize + 20,
                    align: "center",
                    lineBreak: false,
                });
            }
            // 9. Bottom Verification Bar (strictly inside inner border, single line, no page spill)
            doc
                .moveTo(62, pageH - 60)
                .lineTo(pageW - 62, pageH - 60)
                .lineWidth(0.5)
                .strokeColor("#E2E8F0")
                .stroke();
            const footerLine = `${input.footerText || "Verify authenticity using the certificate ID or QR code."}  |  Verify at: ${input.verificationUrl}`;
            doc
                .fillColor("#64748B")
                .font("Helvetica")
                .fontSize(7.5)
                .text(footerLine, 54, pageH - 52, {
                width: pageW - 108,
                align: "center",
                ellipsis: true,
                lineBreak: false,
            });
            doc.end();
        });
        return { pdfBuffer, qrCodeDataUrl };
    }
}
exports.CertificatePdfService = CertificatePdfService;
