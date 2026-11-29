import nodemailer from "nodemailer";
import { db } from "@/lib/db";
import {
  CATEGORY_LABELS,
  PublicUser,
  Role,
  ROLE_LABELS,
} from "@/lib/constants";

// Cached SMTP transporter so we only build it once per server process.
let cachedTransport: nodemailer.Transporter | null | undefined;

// Returns true if an SMTP host was configured in the environment (.env).
function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_HOST.trim());
}

// Build (once) the SMTP connection used to actually send emails, or null when not configured.
function getTransport(): nodemailer.Transporter | null {
  // Only build the transport the first time; reuse it on later calls.
  if (cachedTransport === undefined) {
    if (!smtpConfigured()) {
      cachedTransport = null;
    } else {
      cachedTransport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === "true",
        // Only attach username/password if SMTP_USER is set (some servers are open relay).
        auth: process.env.SMTP_USER
          ? {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS || "",
            }
          : undefined,
      });
    }
  }
  return cachedTransport;
}

// Build a one-line display label for a user, e.g. "Ananya Sharma — B.Tech · 2nd Year · A".
// Never includes the email.
export function publicUserDisplay(u: PublicUser): string {
  const parts: string[] = [u.fullName];
  // For students, append program / year / section so the recipient is recognisable.
  if (u.role === "student") {
    const study = [u.program, u.yearOfStudy, u.section]
      .filter(Boolean)
      .join(" · ");
    if (study) parts.push(study);
  } else if (u.role === "faculty" || u.role === "staff") {
    // For faculty/staff, append department / designation instead.
    const dept = [u.department, u.designation].filter(Boolean).join(" · ");
    if (dept) parts.push(dept);
  }
  return parts.join(" — ");
}

/**
 * Send the "you were appreciated" email to a recipient, the first time an
 * appreciation transitions to APPROVED. Anonymous sender identity is never
 * revealed. Idempotent via the Appreciation.approvalEmailSent flag.
 */
export async function sendApprovalEmail(appreciationId: string): Promise<void> {
  // Load the appreciation plus its sender and recipient so we have everything needed in one query.
  const appreciation = await db.appreciation.findUnique({
    where: { id: appreciationId },
    include: {
      recipient: true,
      sender: true,
    },
  });
  // Silently ignore if the appreciation was deleted.
  if (!appreciation) return;
  // Only email when the appreciation is actually approved.
  if (appreciation.status !== "approved") return;
  // Idempotency guard — never send the same approval email twice.
  if (appreciation.approvalEmailSent) return; // never send twice

  const recipient = appreciation.recipient;
  // Look up the friendly category label (falls back to the raw code).
  const categoryLabel =
    CATEGORY_LABELS[appreciation.category as keyof typeof CATEGORY_LABELS] ||
    appreciation.category;

  // If the sender chose anonymity, hide their name in the email too.
  const senderLabel = appreciation.isAnonymous
    ? "Anonymous"
    : appreciation.sender?.fullName || "A member of the Woxsen community";

  const subject = `You have a new appreciation on GratiWall`;
  // Plain-text version of the email body (used by all email clients as a fallback).
  const text = [
    `Hi ${recipient.fullName},`,
    ``,
    `Your contribution was recognized on GratiWall — the campus appreciation wall.`,
    ``,
    `Category: ${categoryLabel}`,
    `From: ${senderLabel}`,
    `Message:`,
    `"${appreciation.message}"`,
    ``,
    `This appreciation has been reviewed and approved by the GratiWall moderation team.`,
    ``,
    `— GratiWall, Woxsen University`,
  ].join("\n");

  // HTML version with simple inline styles so it renders nicely in most inboxes.
  const html = `
    <div style="font-family: Arial, sans-serif; color: #1f2937; max-width: 560px;">
      <h2 style="margin-bottom: 0;">You have a new appreciation on GratiWall</h2>
      <p>Hi ${escapeHtml(recipient.fullName)},</p>
      <p>Your contribution was recognized on <strong>GratiWall</strong> — the campus appreciation wall.</p>
      <table style="margin: 16px 0; border-collapse: collapse;">
        <tr><td style="padding: 4px 12px 4px 0; color:#6b7280;">Category</td><td><strong>${escapeHtml(categoryLabel)}</strong></td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color:#6b7280;">From</td><td><strong>${escapeHtml(senderLabel)}</strong></td></tr>
      </table>
      <blockquote style="border-left: 4px solid #f59e0b; margin: 16px 0; padding: 8px 16px; background:#fffbeb; font-style: italic;">
        ${escapeHtml(appreciation.message)}
      </blockquote>
      <p style="color:#6b7280; font-size: 13px;">This appreciation has been reviewed and approved by the GratiWall moderation team.</p>
      <p style="margin-top: 24px;">— GratiWall, Woxsen University</p>
    </div>`;

  // Sender address (configurable via env; defaults to a no-reply at Woxsen).
  const fromAddress =
    process.env.SMTP_FROM || "GratiWall <no-reply@woxsen.edu.in>";

  if (!smtpConfigured()) {
    // No SMTP configured in this environment — log the email to the server
    // console so the flow is observable, then mark as sent so we don't retry
    // or accidentally send duplicates later.
    console.log(
      "\n[EMAIL — SMTP not configured, logging instead]\n" +
        `To: ${recipient.email}\n` +
        `Subject: ${subject}\n` +
        `From: ${fromAddress}\n` +
        "----\n" +
        text +
        "\n----\n",
    );
  } else {
    // SMTP configured — actually send the email through the mail server.
    const transport = getTransport()!;
    await transport.sendMail({
      from: fromAddress,
      to: recipient.email,
      subject,
      text,
      html,
    });
  }

  // Mark the email as sent so we never send it again (idempotency).
  await db.appreciation.update({
    where: { id: appreciationId },
    data: { approvalEmailSent: true },
  });
}

// Escape special HTML characters so user-provided text can never break the email template or inject HTML.
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
