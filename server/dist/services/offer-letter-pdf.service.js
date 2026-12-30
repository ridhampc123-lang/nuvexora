"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OfferLetterPdfService = void 0;
const pdfkit_1 = __importDefault(require("pdfkit"));
class OfferLetterPdfService {
    static formatDate(d) {
        return new Date(d).toLocaleDateString("en-IN", {
            year: "numeric",
            month: "long",
            day: "numeric",
        });
    }
    static async generatePdfBuffer(input) {
        return new Promise((resolve, reject) => {
            const doc = new pdfkit_1.default({
                size: "A4",
                margin: 48,
                info: {
                    Title: `Internship Offer Letter - ${input.offerNumber}`,
                    Author: input.organizationName || "Softverra Technologies",
                    Subject: `Internship Joining & Offer Letter for ${input.studentName}`,
                },
            });
            const chunks = [];
            doc.on("data", (chunk) => chunks.push(chunk));
            doc.on("end", () => resolve(Buffer.concat(chunks)));
            doc.on("error", reject);
            const pageW = doc.page.width;
            const contentW = pageW - 96;
            // Top executive header band
            doc.rect(0, 0, pageW, 108).fill("#0F172A");
            doc.rect(0, 104, pageW, 4).fill("#2563EB");
            doc
                .font("Helvetica-Bold")
                .fontSize(20)
                .fillColor("#FFFFFF")
                .text((input.organizationName || "Softverra Technologies").toUpperCase(), 48, 32);
            doc
                .font("Helvetica")
                .fontSize(10)
                .fillColor("#93C5FD")
                .text("INDUSTRIAL TRAINING & INTERNSHIP ENROLLMENT LETTER", 48, 60);
            doc
                .font("Helvetica-Bold")
                .fontSize(10)
                .fillColor("#FFFFFF")
                .text(`Offer Ref: ${input.offerNumber}`, pageW - 240, 34, {
                width: 192,
                align: "right",
            });
            doc
                .font("Helvetica")
                .fontSize(9)
                .fillColor("#CBD5E1")
                .text(`Issued: ${this.formatDate(input.issuedAt)}`, pageW - 240, 52, {
                width: 192,
                align: "right",
            });
            let y = 132;
            // Recipient block
            doc
                .font("Helvetica-Bold")
                .fontSize(10)
                .fillColor("#64748B")
                .text("TO,", 48, y);
            y += 16;
            doc
                .font("Helvetica-Bold")
                .fontSize(15)
                .fillColor("#0F172A")
                .text(input.studentName, 48, y);
            y += 20;
            doc
                .font("Helvetica")
                .fontSize(10)
                .fillColor("#475569")
                .text(`Email: ${input.email}   |   Phone: ${input.phone}`, 48, y);
            y += 16;
            if (input.collegeName || input.fieldOfStudy || input.semester) {
                const academicParts = [
                    input.collegeName ? `College: ${input.collegeName}` : "",
                    input.fieldOfStudy ? `Field: ${input.fieldOfStudy}` : "",
                    input.semester ? `Semester: ${input.semester}` : "",
                ].filter(Boolean);
                doc
                    .font("Helvetica")
                    .fontSize(9.5)
                    .fillColor("#64748B")
                    .text(academicParts.join("   |   "), 48, y, { width: contentW });
                y += 18;
            }
            else {
                y += 12;
            }
            // Subject line
            doc
                .font("Helvetica-Bold")
                .fontSize(12)
                .fillColor("#1D4ED8")
                .text(`Subject: Enrollment Confirmation — Industrial Training & Internship (${input.courseName})`, 48, y, {
                width: contentW,
            });
            y += 26;
            // Greeting & Body
            doc
                .font("Helvetica")
                .fontSize(10.5)
                .fillColor("#1E293B")
                .text(`Dear ${input.studentName},`, 48, y);
            y += 20;
            doc.text(`We are pleased to confirm your enrollment in the Industrial Training & Internship Program at ${input.organizationName} in "${input.courseName}". Please find your confirmed training schedule, joining details, and program terms below:`, 48, y, { width: contentW, lineGap: 4 });
            y = doc.y + 18;
            // Schedule & Program Details Table Card
            const cardTop = y;
            const rows = [
                ["Offer / Enrollment ID", input.offerNumber],
                ["Training & Internship Track", input.courseName],
                ["Duration", `${input.durationLabel} (${input.durationDays} Days)`],
                ...(input.showModeOnLetter !== false
                    ? [
                        [
                            "Training Mode",
                            input.mode === "offline"
                                ? `Offline (${input.officeAddress})`
                                : "Online (Live Remote Studio)",
                        ],
                    ]
                    : []),
                ["Assigned Time Slot", input.timeSlot],
                ["Joining / Start Date", this.formatDate(input.startDate)],
                ["Completion / End Date", this.formatDate(input.endDate)],
                [
                    "Training & Mentorship Fee",
                    input.amountInr > 0
                        ? `INR ${input.amountInr.toLocaleString("en-IN")} (${input.paymentStatus.toUpperCase()})`
                        : "FREE / WAIVED",
                ],
            ];
            const rowH = 26;
            const cardH = rows.length * rowH + 16;
            doc
                .roundedRect(48, cardTop, contentW, cardH, 8)
                .fillAndStroke("#F8FAFC", "#CBD5E1");
            let rowY = cardTop + 10;
            for (const [label, value] of rows) {
                doc
                    .font("Helvetica-Bold")
                    .fontSize(9.5)
                    .fillColor("#475569")
                    .text(label, 64, rowY + 6, { width: 165 });
                doc
                    .font("Helvetica-Bold")
                    .fontSize(9.5)
                    .fillColor("#0F172A")
                    .text(value, 236, rowY + 6, { width: contentW - 204 });
                rowY += rowH;
            }
            y = cardTop + cardH + 22;
            // Completion & Certification Clause
            doc
                .font("Helvetica-Bold")
                .fontSize(10.5)
                .fillColor("#0F172A")
                .text("Internship Guidelines & Certification Policy:", 48, y);
            y += 16;
            const bullets = [
                "1. Your Completion Certificate will be issued strictly after full fee settlement, completion of the full program duration, and successful project evaluation.",
                "2. Regular attendance during your assigned time slot is mandatory for eligibility.",
                "3. This is a structured industrial training & mentorship program; it does not constitute an employment contract or guarantee of job placement.",
            ];
            doc.font("Helvetica").fontSize(9.5).fillColor("#334155");
            for (const line of bullets) {
                doc.text(line, 48, y, { width: contentW, lineGap: 3 });
                y = doc.y + 6;
            }
            y += 22;
            // Signature Block
            doc
                .font("Helvetica")
                .fontSize(10)
                .fillColor("#334155")
                .text("For and on behalf of", 48, y);
            y += 14;
            doc
                .font("Helvetica-Bold")
                .fontSize(11)
                .fillColor("#0F172A")
                .text(input.organizationName || "Softverra Technologies", 48, y);
            y += 32;
            doc.moveTo(48, y).lineTo(228, y).strokeColor("#94A3B8").lineWidth(1).stroke();
            y += 6;
            doc.font("Helvetica-Bold").fontSize(10).fillColor("#0F172A").text(input.signatoryName, 48, y);
            doc.font("Helvetica").fontSize(9).fillColor("#64748B").text(input.signatoryTitle, 48, y + 13);
            // Footer
            doc
                .font("Helvetica")
                .fontSize(8)
                .fillColor("#94A3B8")
                .text(`This is a system-generated Internship Offer & Joining Letter (${input.offerNumber}).`, 48, doc.page.height - 48, { width: contentW, align: "center" });
            doc.end();
        });
    }
}
exports.OfferLetterPdfService = OfferLetterPdfService;
