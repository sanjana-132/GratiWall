import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { isValidTransition, ROLES, Status, STATUS } from "@/lib/constants";
import { sendApprovalEmail } from "@/lib/email";

// Maps a moderation action from the admin UI to the resulting appreciation status.
// action -> resulting status
const ACTION_TO_STATUS: Record<string, Status> = {
  approve: STATUS.APPROVED,
  reject: STATUS.REJECTED,
  flag: STATUS.FLAGGED,
};

// PATCH /api/admin/appreciations/[id]/moderate — an admin approves, rejects, or flags an appreciation (with optional reason).
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  // Restrict this endpoint to admins only; reject everyone else.
  const auth = await requireRole(req, [ROLES.ADMIN]);
  if (auth.error) return auth.error;
  const me = auth.user!;

  // Unwrap the dynamic [id] route parameter from the URL.
  const { id } = await params;

  // Try to read the JSON body the browser sent; if it isn't valid JSON, reject the request.
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Pull the action (approve/reject/flag) and optional reason from the request body.
  const action = String(body?.action || "");
  const reason = body?.reason ? String(body.reason).trim() : null;

  // The action must be one of the three known moderation actions.
  if (!ACTION_TO_STATUS[action]) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }
  const targetStatus = ACTION_TO_STATUS[action];

  // Load the existing appreciation from the database so we can check its current status.
  const appreciation = await db.appreciation.findUnique({ where: { id } });
  if (!appreciation)
    return NextResponse.json({ error: "Appreciation not found" }, { status: 404 });

  const currentStatus = appreciation.status as Status;

  // Enforce the valid status lifecycle — e.g. an approved appreciation can't be re-approved.
  if (!isValidTransition(currentStatus, targetStatus)) {
    return NextResponse.json(
      { error: `Cannot move from "${currentStatus}" to "${targetStatus}"` },
      { status: 400 },
    );
  }

  // reason required when rejecting/flagging (helpful), optional on approve.
  const finalReason = reason;

  // Apply the moderation: set the new status, record who did it, when, and why.
  const updated = await db.appreciation.update({
    where: { id },
    data: {
      status: targetStatus,
      moderatedById: me.id,
      moderatedAt: new Date(),
      moderationReason: finalReason,
    },
    include: { sender: true, recipient: true, moderatedBy: true },
  });

  // On approve, send the approval email to the recipient exactly once
  // (sendApprovalEmail is idempotent via approvalEmailSent flag and is
  // anonymous-safe — it never reveals the sender's identity).
  if (targetStatus === STATUS.APPROVED) {
    try {
      await sendApprovalEmail(updated.id);
    } catch (e) {
      console.error("[sendApprovalEmail] failed:", e);
      // We don't surface this to the admin; the appreciation is already approved.
    }
  }

  return NextResponse.json({ appreciation: updated });
}
