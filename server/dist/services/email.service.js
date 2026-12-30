"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendCertificateCorrectionUpdateEmail = exports.sendCertificatePaymentFailedEmail = exports.sendCertificateRevokedEmail = exports.sendCertificateIssuedEmail = exports.sendCertificateApplicationEmail = exports.sendCareerAssistanceCandidateEmail = exports.sendCareerAssistanceConfirmationEmail = exports.sendLeadMeetingLinkEmail = exports.sendMeetingInviteEmail = exports.sendClientWelcomeEmail = exports.sendWelcomeEmail = exports.sendEmail = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
const sendEmail = async ({ to, subject, html, }) => {
    try {
        const smtpUser = process.env.SMTP_USER?.trim();
        const smtpPass = process.env.SMTP_PASS?.trim();
        if (!smtpUser || !smtpPass || smtpUser.includes("example.com") || smtpPass === "your-password" || smtpPass === "xxxx") {
            if (process.env.NODE_ENV === "production") {
                throw new Error("Email Service Mock Mode is disabled in production. Please provide valid SMTP credentials in .env");
            }
            console.log(`[Email Service (Mock Mode)] Skipped live delivery to ${to}. Subject: "${subject}".`);
            return false;
        }
        const transporter = nodemailer_1.default.createTransport({
            host: process.env.SMTP_HOST || "smtp.gmail.com",
            port: parseInt(process.env.SMTP_PORT || "587", 10),
            secure: process.env.SMTP_SECURE === "true",
            auth: {
                user: smtpUser,
                pass: smtpPass,
            },
        });
        await transporter.sendMail({
            from: process.env.SMTP_FROM || `Softverra Technologies <${smtpUser}>`,
            to,
            subject,
            html,
        });
        console.log(`[Email Service] Email sent successfully to ${to}`);
        return true;
    }
    catch (error) {
        if (error?.code === "EAUTH" || error?.responseCode === 535 || error?.message?.includes("Invalid login")) {
            console.warn(`[Email Service Warning] Could not send email to ${to} due to invalid SMTP credentials (SMTP_USER/SMTP_PASS in .env). System flow continued normally.`);
        }
        else {
            console.warn(`[Email Service Warning] Failed to send email to ${to}: ${error?.message || error}. System flow continued normally.`);
        }
        return false;
    }
};
exports.sendEmail = sendEmail;
const sendWelcomeEmail = async (email, name, activationUrl) => {
    const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px;">
      <h2 style="color: #0f172a;">Welcome to Softverra Technologies</h2>
      <p style="color: #475569; font-size: 16px;">Hello ${name},</p>
      <p style="color: #475569; font-size: 16px;">Your employee portal account has been successfully created. We are thrilled to have you onboard.</p>
      <p style="color: #475569; font-size: 16px;">Please activate your account and securely set your password by clicking the button below. This activation link expires in 24 hours.</p>
      <a href="${activationUrl}" style="display: inline-block; padding: 14px 28px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 8px; font-weight: bold; margin-top: 10px; margin-bottom: 20px;">Activate Your Account</a>
      <p style="color: #475569; font-size: 14px;">If you have any questions, please contact our IT support team.</p>
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-top: 30px; margin-bottom: 30px;">
      <p style="color: #94a3b8; font-size: 12px;">&copy; ${new Date().getFullYear()} Softverra Technologies. All rights reserved.</p>
    </div>
  `;
    await (0, exports.sendEmail)({ to: email, subject: "Welcome to Softverra - Activate Your Account", html });
};
exports.sendWelcomeEmail = sendWelcomeEmail;
const sendClientWelcomeEmail = async (email, name, accountManager, activationUrl) => {
    const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px;">
      <h2 style="color: #0f172a;">Welcome to Softverra Client Portal</h2>
      <p style="color: #475569; font-size: 16px;">Hello ${name},</p>
      <p style="color: #475569; font-size: 16px;">We are excited to partner with you. Your secure Client Portal account has been created.</p>
      <p style="color: #475569; font-size: 16px;">Your dedicated Account Manager is <strong>${accountManager}</strong>.</p>
      <p style="color: #475569; font-size: 16px;">To access your project updates, files, and invoices, please activate your account and set your password by clicking the button below. This link expires in 24 hours.</p>
      <a href="${activationUrl}" style="display: inline-block; padding: 14px 28px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 8px; font-weight: bold; margin-top: 10px; margin-bottom: 20px;">Activate Client Portal</a>
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-top: 30px; margin-bottom: 30px;">
      <p style="color: #94a3b8; font-size: 12px;">&copy; ${new Date().getFullYear()} Softverra Technologies. All rights reserved.</p>
    </div>
  `;
    await (0, exports.sendEmail)({ to: email, subject: "Welcome to Softverra - Client Portal Access", html });
};
exports.sendClientWelcomeEmail = sendClientWelcomeEmail;
const sendMeetingInviteEmail = async (employeeName, employeeEmail, meeting) => {
    const formattedDate = new Date(meeting.meetingDate).toLocaleDateString("en-US", {
        weekday: "long", year: "numeric", month: "long", day: "numeric"
    });
    const html = `
    <div style="font-family: sans-serif; max-width: 620px; margin: 0 auto; padding: 0; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0;">
      <!-- Header -->
      <div style="background: linear-gradient(135deg, #1e3a8a 0%, #312e81 100%); padding: 40px 32px; text-align: center;">
        <div style="width: 60px; height: 60px; background: rgba(255,255,255,0.15); border-radius: 16px; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 16px;">
          <span style="font-size: 28px;">📅</span>
        </div>
        <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px;">Meeting Invitation</h1>
        <p style="color: #93c5fd; margin: 8px 0 0; font-size: 14px;">You have been invited to a meeting</p>
      </div>

      <!-- Body -->
      <div style="background: #ffffff; padding: 32px;">
        <p style="color: #475569; font-size: 15px; margin: 0 0 24px;">Hello <strong style="color: #0f172a;">${employeeName}</strong>,</p>
        <p style="color: #475569; font-size: 15px; margin: 0 0 28px;">
          <strong style="color: #0f172a;">${meeting.organizerName}</strong> has scheduled a meeting and added you as an attendee. Please find the details below.
        </p>

        <!-- Meeting Card -->
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; margin-bottom: 28px;">
          <h2 style="color: #1e40af; font-size: 18px; font-weight: 800; margin: 0 0 16px;">${meeting.title}</h2>
          
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 6px 0; color: #94a3b8; font-size: 13px; font-weight: 600; width: 40%;">📆 DATE</td>
              <td style="padding: 6px 0; color: #0f172a; font-size: 13px; font-weight: 700;">${formattedDate}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #94a3b8; font-size: 13px; font-weight: 600;">🕐 TIME SLOT</td>
              <td style="padding: 6px 0; color: #0f172a; font-size: 13px; font-weight: 700;">${meeting.timeSlot} (${meeting.timezone})</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #94a3b8; font-size: 13px; font-weight: 600;">💬 TOPIC</td>
              <td style="padding: 6px 0; color: #475569; font-size: 13px;">${meeting.topic}</td>
            </tr>
          </table>
        </div>

        ${meeting.meetingLink ? `
        <div style="text-align: center; margin-bottom: 28px;">
          <a href="${meeting.meetingLink}" 
             style="display: inline-block; padding: 14px 32px; background: linear-gradient(135deg, #2563eb, #4f46e5); color: white; text-decoration: none; border-radius: 10px; font-weight: 800; font-size: 15px; letter-spacing: 0.2px; box-shadow: 0 4px 14px rgba(37,99,235,0.35);">
            🎥 Join Meeting
          </a>
        </div>
        ` : `
        <div style="background: #fef9c3; border: 1px solid #fde047; border-radius: 10px; padding: 14px 18px; margin-bottom: 28px;">
          <p style="color: #713f12; font-size: 13px; margin: 0;">⚠️ No meeting link has been added yet. Please check the Employee Portal for updates.</p>
        </div>
        `}

        <p style="color: #64748b; font-size: 13px; margin: 0 0 4px;">
          You can view all your scheduled meetings in your Employee Portal under 
          <strong style="color: #2563eb;">Dashboard → Upcoming Meetings</strong>.
        </p>
      </div>

      <!-- Footer -->
      <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 20px 32px; text-align: center;">
        <p style="color: #94a3b8; font-size: 12px; margin: 0;">© ${new Date().getFullYear()} Softverra Technologies. All rights reserved.</p>
      </div>
    </div>
  `;
    await (0, exports.sendEmail)({
        to: employeeEmail,
        subject: `📅 Meeting Invitation: ${meeting.title} on ${formattedDate}`,
        html,
    });
};
exports.sendMeetingInviteEmail = sendMeetingInviteEmail;
const sendLeadMeetingLinkEmail = async ({ toEmail, clientName, meetingLink, meetingTime, adminNote, }) => {
    const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; padding: 0; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 10px 25px rgba(0,0,0,0.05);">
      <!-- Header -->
      <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 36px 32px; text-align: center;">
        <div style="width: 54px; height: 54px; background: rgba(37, 99, 235, 0.2); border: 1px solid rgba(59, 130, 246, 0.3); border-radius: 14px; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 12px;">
          <span style="font-size: 26px;">🎥</span>
        </div>
        <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px;">Strategy Call & Meeting Link</h1>
        <p style="color: #94a3b8; margin: 6px 0 0; font-size: 14px;">Softverra Technologies Team</p>
      </div>

      <!-- Body -->
      <div style="background: #ffffff; padding: 32px;">
        <p style="color: #334155; font-size: 15px; margin: 0 0 20px;">Hello <strong style="color: #0f172a;">${clientName}</strong>,</p>
        <p style="color: #475569; font-size: 15px; margin: 0 0 24px; line-height: 1.6;">
          Thank you for reaching out to Softverra Technologies regarding your project. Our team has reviewed your inquiry and scheduled a strategy session to discuss your roadmap, architecture, and scope.
        </p>

        <!-- Meeting Details Box -->
        <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 14px; padding: 22px; margin-bottom: 28px;">
          <h3 style="color: #1e293b; font-size: 15px; font-weight: 700; margin: 0 0 14px; text-transform: uppercase; tracking: 0.5px;">Meeting Overview</h3>
          
          ${meetingTime ? `
          <div style="margin-bottom: 12px; display: flex; align-items: center;">
            <span style="color: #64748b; font-size: 13px; font-weight: 600; width: 120px;">🗓️ SCHEDULED:</span>
            <span style="color: #0f172a; font-size: 14px; font-weight: 700;">${meetingTime}</span>
          </div>
          ` : ''}

          ${adminNote ? `
          <div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid #e2e8f0;">
            <span style="color: #64748b; font-size: 12px; font-weight: 700; text-transform: uppercase; display: block; margin-bottom: 4px;">Note from Our Team:</span>
            <p style="color: #334155; font-size: 13px; margin: 0; line-height: 1.5; font-style: italic; background: #ffffff; padding: 10px 14px; border-radius: 8px; border: 1px solid #e2e8f0;">"${adminNote}"</p>
          </div>
          ` : ''}
        </div>

        <!-- Call to Action Button -->
        <div style="text-align: center; margin: 32px 0;">
          <a href="${meetingLink}" 
             target="_blank"
             style="display: inline-block; padding: 16px 36px; background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: #ffffff; text-decoration: none; border-radius: 12px; font-weight: 800; font-size: 16px; letter-spacing: 0.3px; box-shadow: 0 6px 20px rgba(37, 99, 235, 0.35);">
            🎥 Click Here to Join Meeting
          </a>
        </div>

        <div style="background: #f1f5f9; border-radius: 10px; padding: 14px 16px; margin-top: 24px; text-align: center;">
          <p style="color: #64748b; font-size: 12px; margin: 0 0 6px;">Direct Link URL (if button doesn't open):</p>
          <a href="${meetingLink}" style="color: #2563eb; font-size: 13px; word-break: break-all; font-weight: 600;">${meetingLink}</a>
        </div>
      </div>

      <!-- Footer -->
      <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 20px 32px; text-align: center;">
        <p style="color: #64748b; font-size: 13px; font-weight: 600; margin: 0 0 4px;">Softverra Technologies Private Limited</p>
        <p style="color: #94a3b8; font-size: 12px; margin: 0;">Need to reschedule? Reply directly to this email.</p>
      </div>
    </div>
  `;
    return await (0, exports.sendEmail)({
        to: toEmail,
        subject: `🎥 Google Meet & Strategy Session Invitation - Softverra Technologies`,
        html,
    });
};
exports.sendLeadMeetingLinkEmail = sendLeadMeetingLinkEmail;
const sendCareerAssistanceConfirmationEmail = async ({ toEmail, candidateName, registrationReference, paymentReference, amountInr = 299, }) => {
    const safeName = candidateName.replace(/[<>]/g, "");
    const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background: #ffffff;">
      <div style="background: #0f172a; padding: 32px; text-align: center;">
        <p style="color: #60a5fa; font-size: 12px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; margin: 0 0 8px;">Softverra Technologies</p>
        <h1 style="color: #ffffff; font-size: 22px; margin: 0; font-weight: 800;">Career Assistance Registration Confirmed</h1>
      </div>
      <div style="padding: 32px; color: #334155;">
        <p style="font-size: 15px; margin: 0 0 16px;">Hello <strong>${safeName}</strong>,</p>
        <p style="font-size: 15px; line-height: 1.6; margin: 0 0 24px;">
          Thank you for registering for the <strong>Softverra Career Assistance Program</strong>. Your registration and one-time ₹${amountInr} fee payment have been verified.
        </p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Program</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 700; text-align: right;">Career Assistance Program</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Registration Reference</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 700; font-family: monospace; text-align: right;">${registrationReference}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Amount Paid</td>
              <td style="padding: 6px 0; color: #059669; font-weight: 700; text-align: right;">₹${amountInr} INR</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Payment Reference</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 700; font-family: monospace; text-align: right;">${paymentReference}</td>
            </tr>
          </table>
        </div>
        <h3 style="font-size: 14px; color: #0f172a; margin: 0 0 8px;">What Happens Next?</h3>
        <ol style="font-size: 14px; line-height: 1.6; color: #475569; padding-left: 18px; margin: 0 0 24px;">
          <li>Our career guidance team reviews your submitted profile, resume, and career challenges.</li>
          <li>A Softverra representative will contact you via email, phone, or WhatsApp to schedule your initial guidance interaction.</li>
          <li>You will receive personalized improvement recommendations tailored to your profile.</li>
        </ol>
        <p style="font-size: 13px; color: #64748b; line-height: 1.5; margin: 0;">
          Note: This program provides career assessment and personalized guidance and does not guarantee job placement or interview selection.
          For questions, write to <a href="mailto:contact@softverra.tech" style="color: #2563eb;">contact@softverra.tech</a> or call +91 9213612847.
        </p>
      </div>
      <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 32px; text-align: center; font-size: 12px; color: #94a3b8;">
        &copy; ${new Date().getFullYear()} Softverra Technologies. All rights reserved.
      </div>
    </div>
  `;
    return await (0, exports.sendEmail)({
        to: toEmail,
        subject: `Career Assistance Registration Confirmed (${registrationReference}) - Softverra Technologies`,
        html,
    });
};
exports.sendCareerAssistanceConfirmationEmail = sendCareerAssistanceConfirmationEmail;
const sendCareerAssistanceCandidateEmail = async ({ toEmail, candidateName, registrationReference, subject, message, senderName, }) => {
    const safeName = candidateName.replace(/[<>]/g, "");
    const safeBody = message.replace(/[<>]/g, "").replace(/\n/g, "<br/>");
    const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background: #ffffff;">
      <div style="background: #0f172a; padding: 24px 32px;">
        <p style="color: #60a5fa; font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; margin: 0 0 6px;">Softverra Career Assistance Program</p>
        <h2 style="color: #ffffff; font-size: 18px; margin: 0;">Update on Reference ${registrationReference}</h2>
      </div>
      <div style="padding: 28px 32px; color: #334155;">
        <p style="font-size: 15px; margin: 0 0 16px;">Hello <strong>${safeName}</strong>,</p>
        <div style="font-size: 14px; line-height: 1.7; color: #334155; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin-bottom: 20px;">
          ${safeBody}
        </div>
        <p style="font-size: 13px; color: #64748b; margin: 0;">
          Regards,<br/>
          <strong>${senderName.replace(/[<>]/g, "")}</strong><br/>
          Softverra Technologies · contact@softverra.tech · +91 9213612847
        </p>
      </div>
    </div>
  `;
    return await (0, exports.sendEmail)({
        to: toEmail,
        subject,
        html,
    });
};
exports.sendCareerAssistanceCandidateEmail = sendCareerAssistanceCandidateEmail;
const sendCertificateApplicationEmail = async ({ email, name, applicationReference, serviceTitle, amountInr, }) => {
    const safeName = name.replace(/[<>]/g, "");
    const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; background: #ffffff;">
      <div style="background: #0f172a; padding: 24px 32px;">
        <p style="color: #60a5fa; font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; margin: 0 0 6px;">Softverra Certificate Portal</p>
        <h2 style="color: #ffffff; font-size: 18px; margin: 0;">Application Submitted (${applicationReference})</h2>
      </div>
      <div style="padding: 28px 32px; color: #334155;">
        <p style="font-size: 15px;">Hello <strong>${safeName}</strong>,</p>
        <p style="font-size: 14px; line-height: 1.6;">Your certificate application for <strong>${serviceTitle.replace(/[<>]/g, "")}</strong> has been recorded with reference <strong>${applicationReference}</strong> (Fee: ₹${amountInr}).</p>
        <p style="font-size: 14px; line-height: 1.6;">Once your Razorpay payment is verified, your official certificate PDF will be generated automatically.</p>
      </div>
    </div>
  `;
    return (0, exports.sendEmail)({ to: email, subject: `Certificate Application Received (${applicationReference})`, html });
};
exports.sendCertificateApplicationEmail = sendCertificateApplicationEmail;
const sendCertificateIssuedEmail = async ({ email, name, certificateNumber, courseName, categoryName, verificationUrl, applicationReference, }) => {
    const safeName = name.replace(/[<>]/g, "");
    const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; background: #ffffff;">
      <div style="background: #0f172a; padding: 24px 32px;">
        <p style="color: #34d399; font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; margin: 0 0 6px;">Certificate Issued</p>
        <h2 style="color: #ffffff; font-size: 18px; margin: 0;">${certificateNumber}</h2>
      </div>
      <div style="padding: 28px 32px; color: #334155;">
        <p style="font-size: 15px;">Congratulations <strong>${safeName}</strong>,</p>
        <p style="font-size: 14px; line-height: 1.6;">Your <strong>${categoryName.replace(/[<>]/g, "")}</strong> for <strong>${courseName.replace(/[<>]/g, "")}</strong> has been officially issued (Application: ${applicationReference}).</p>
        <p style="font-size: 14px;"><strong>Certificate ID:</strong> ${certificateNumber}</p>
        <div style="margin: 22px 0;">
          <a href="${verificationUrl}" style="display: inline-block; padding: 12px 24px; background: #1d4ed8; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">Verify Certificate Online</a>
        </div>
        <p style="font-size: 12px; color: #64748b;">You can download your PDF anytime from the Certificate Portal using your application reference or account.</p>
      </div>
    </div>
  `;
    return (0, exports.sendEmail)({ to: email, subject: `Your Softverra Certificate is Ready (${certificateNumber})`, html });
};
exports.sendCertificateIssuedEmail = sendCertificateIssuedEmail;
const sendCertificateRevokedEmail = async ({ email, name, certificateNumber, reason, }) => {
    const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #fecaca; border-radius: 14px; overflow: hidden; background: #ffffff;">
      <div style="background: #991b1b; padding: 24px 32px;">
        <h2 style="color: #ffffff; font-size: 18px; margin: 0;">Certificate Revocation Notice (${certificateNumber})</h2>
      </div>
      <div style="padding: 28px 32px; color: #334155;">
        <p style="font-size: 15px;">Hello <strong>${name.replace(/[<>]/g, "")}</strong>,</p>
        <p style="font-size: 14px; line-height: 1.6;">Certificate <strong>${certificateNumber}</strong> has been revoked by Softverra Technologies.</p>
        <p style="font-size: 14px;"><strong>Reason:</strong> ${reason.replace(/[<>]/g, "")}</p>
      </div>
    </div>
  `;
    return (0, exports.sendEmail)({ to: email, subject: `Certificate Revoked (${certificateNumber}) - Softverra Technologies`, html });
};
exports.sendCertificateRevokedEmail = sendCertificateRevokedEmail;
const sendCertificatePaymentFailedEmail = async ({ email, name, applicationReference, reason, }) => {
    const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; background: #ffffff;">
      <div style="background: #0f172a; padding: 24px 32px;">
        <h2 style="color: #ffffff; font-size: 18px; margin: 0;">Payment Not Completed (${applicationReference})</h2>
      </div>
      <div style="padding: 28px 32px; color: #334155;">
        <p style="font-size: 15px;">Hello <strong>${name.replace(/[<>]/g, "")}</strong>,</p>
        <p style="font-size: 14px; line-height: 1.6;">Your payment for application <strong>${applicationReference}</strong> could not be completed${reason ? ` (${reason.replace(/[<>]/g, "")})` : ""}. You can retry payment anytime using your application reference.</p>
      </div>
    </div>
  `;
    return (0, exports.sendEmail)({ to: email, subject: `Payment Incomplete for ${applicationReference}`, html });
};
exports.sendCertificatePaymentFailedEmail = sendCertificatePaymentFailedEmail;
const sendCertificateCorrectionUpdateEmail = async ({ email, name, certificateNumber, status, reviewNotes, }) => {
    const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; background: #ffffff;">
      <div style="background: #0f172a; padding: 24px 32px;">
        <h2 style="color: #ffffff; font-size: 18px; margin: 0;">Correction Request ${status.toUpperCase()} (${certificateNumber})</h2>
      </div>
      <div style="padding: 28px 32px; color: #334155;">
        <p style="font-size: 15px;">Hello <strong>${name.replace(/[<>]/g, "")}</strong>,</p>
        <p style="font-size: 14px; line-height: 1.6;">Your correction request for certificate <strong>${certificateNumber}</strong> has been marked as <strong>${status}</strong>.</p>
        ${reviewNotes ? `<p style="font-size: 14px;"><strong>Notes:</strong> ${reviewNotes.replace(/[<>]/g, "")}</p>` : ""}
      </div>
    </div>
  `;
    return (0, exports.sendEmail)({ to: email, subject: `Certificate Correction Request ${status} (${certificateNumber})`, html });
};
exports.sendCertificateCorrectionUpdateEmail = sendCertificateCorrectionUpdateEmail;
