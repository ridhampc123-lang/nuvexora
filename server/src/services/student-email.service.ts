import { sendEmail } from "./email.service.js";

export const sendStudentInvitationEmail = async (params: {
  email: string;
  name: string;
  studentId: string;
  courseName?: string;
  batchName?: string;
  portalLoginUrl: string;
  activationUrl: string;
}) => {
  const html = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 620px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
      <div style="background-color: #0f172a; padding: 32px 28px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 700;">Welcome to Softverra Technologies</h1>
        <p style="color: #94a3b8; margin: 8px 0 0; font-size: 14px;">Student Learning &amp; Management Portal</p>
      </div>
      <div style="padding: 32px 28px; color: #334155;">
        <p style="font-size: 16px; margin-top: 0;">Hello <strong>${params.name}</strong>,</p>
        <p style="font-size: 15px; line-height: 1.6;">
          Your student account has been created at Softverra Technologies. Below are your enrollment details and secure account activation link.
        </p>

        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 24px 0;">
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 6px 0; color: #64748b; width: 40%;">Student ID</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${params.studentId}</td>
            </tr>
            ${
              params.courseName
                ? `<tr>
              <td style="padding: 6px 0; color: #64748b;">Course</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${params.courseName}</td>
            </tr>`
                : ""
            }
            ${
              params.batchName
                ? `<tr>
              <td style="padding: 6px 0; color: #64748b;">Batch</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${params.batchName}</td>
            </tr>`
                : ""
            }
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Portal Login URL</td>
              <td style="padding: 6px 0;"><a href="${params.portalLoginUrl}" style="color: #2563eb; text-decoration: none;">${params.portalLoginUrl}</a></td>
            </tr>
          </table>
        </div>

        <p style="font-size: 14px; line-height: 1.6;">
          <strong>Account Activation Instructions:</strong><br/>
          Click the button below to verify your email and set your own password. This single-use activation link expires in <strong>48 hours</strong>.
        </p>

        <div style="text-align: center; margin: 28px 0;">
          <a href="${params.activationUrl}" style="display: inline-block; padding: 14px 28px; background-color: #2563eb; color: #ffffff; text-decoration: none; border-radius: 10px; font-weight: 700; font-size: 15px;">
            Activate Account &amp; Set Password
          </a>
        </div>

        <p style="font-size: 13px; color: #64748b; line-height: 1.5;">
          For security reasons, we never send passwords by email. If the button above does not work, copy and paste this URL into your browser:<br/>
          <span style="word-break: break-all; color: #475569;">${params.activationUrl}</span>
        </p>
      </div>
      <div style="background-color: #f8fafc; padding: 16px 28px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #94a3b8;">
        &copy; ${new Date().getFullYear()} Softverra Technologies. All rights reserved.
      </div>
    </div>
  `;

  return sendEmail({
    to: params.email,
    subject: `Welcome to Softverra Student Portal (${params.studentId}) — Activate Your Account`,
    html,
  });
};

export const sendStudentPortalEmail = async (params: {
  to: string;
  studentName: string;
  subject: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
}) => {
  const html = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
      <div style="background-color: #0f172a; padding: 24px 28px;">
        <h2 style="color: #ffffff; margin: 0; font-size: 18px;">${params.heading}</h2>
      </div>
      <div style="padding: 28px; color: #334155; font-size: 15px; line-height: 1.6;">
        <p style="margin-top: 0;">Hello <strong>${params.studentName}</strong>,</p>
        ${params.bodyHtml}
        ${
          params.ctaLabel && params.ctaUrl
            ? `<div style="margin: 24px 0;">
                <a href="${params.ctaUrl}" style="display: inline-block; padding: 12px 24px; background-color: #2563eb; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">${params.ctaLabel}</a>
              </div>`
            : ""
        }
      </div>
      <div style="background-color: #f8fafc; padding: 14px 28px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8;">
        Softverra Technologies Student Portal
      </div>
    </div>
  `;

  return sendEmail({ to: params.to, subject: params.subject, html });
};
