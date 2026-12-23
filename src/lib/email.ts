import { Resend } from "resend";

const RESEND_API_KEY = import.meta.env.VITE_RESEND_API_KEY || "demo-key";

const resend = new Resend(RESEND_API_KEY);

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(options: EmailOptions): Promise<void> {
  // In development without a real API key, log instead of sending
  if (!import.meta.env.VITE_RESEND_API_KEY) {
    console.log("[email] Would send email:", {
      to: options.to,
      subject: options.subject,
      preview: options.html.slice(0, 100),
    });
    return;
  }

  await resend.emails.send({
    from: "Campus Care <noreply@springfield.edu>",
    to: options.to,
    subject: options.subject,
    html: options.html,
    text: options.text,
  });
}

export async function sendBookingApprovedEmail(
  to: string,
  studentName: string,
  counselorName: string,
  startsAt: string
): Promise<void> {
  await sendEmail({
    to,
    subject: "Your consultation slot has been approved",
    html: `
      <h2>Hello ${studentName},</h2>
      <p>Your consultation slot with <strong>${counselorName}</strong> has been approved.</p>
      <p><strong>Time:</strong> ${startsAt}</p>
      <p>We look forward to seeing you.</p>
    `,
    text: `Hello ${studentName},\n\nYour consultation slot with ${counselorName} has been approved.\nTime: ${startsAt}\n\nWe look forward to seeing you.`,
  });
}

export async function sendBookingDeclinedEmail(
  to: string,
  studentName: string,
  counselorName: string,
  reason?: string
): Promise<void> {
  await sendEmail({
    to,
    subject: "Your consultation slot request was declined",
    html: `
      <h2>Hello ${studentName},</h2>
      <p>Your consultation slot request with <strong>${counselorName}</strong> was declined.</p>
      ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ""}
      <p>You can book another slot from your dashboard.</p>
    `,
    text: `Hello ${studentName},\n\nYour consultation slot request with ${counselorName} was declined.\n${reason ? `Reason: ${reason}\n` : ""}You can book another slot from your dashboard.`,
  });
}

export async function sendDocumentReviewedEmail(
  to: string,
  fileName: string,
  status: "verified" | "rejected",
  reason?: string
): Promise<void> {
  await sendEmail({
    to,
    subject: `Your document "${fileName}" has been ${status}`,
    html: `
      <h2>Document Review Update</h2>
      <p>Your document <strong>"${fileName}"</strong> has been <strong>${status}</strong>.</p>
      ${status === "rejected" && reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ""}
    `,
    text: `Document Review Update\n\nYour document "${fileName}" has been ${status}.\n${status === "rejected" && reason ? `Reason: ${reason}\n` : ""}`,
  });
}

export async function sendOtpEmail(
  to: string,
  otp: string,
  firstName?: string
): Promise<{ devOtp?: string }> {
  const greeting = firstName ? `Hello ${firstName},` : "Hello,";
  await sendEmail({
    to,
    subject: "Your Campus Care Verification OTP",
    html: `
      <h2>${greeting}</h2>
      <p>Use the following 6-digit verification code to complete your TKMCE Campus Care registration:</p>
      <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #0f766e;">${otp}</p>
      <p>This code expires in 10 minutes. If you did not request this, please ignore this email.</p>
    `,
    text: `${greeting}\n\nYour Campus Care verification OTP is: ${otp}\n\nThis code expires in 10 minutes.`,
  });

  if (!import.meta.env.VITE_RESEND_API_KEY) {
    return { devOtp: otp };
  }
  return {};
}
