import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import {
  CATEGORY_LABELS,
  type Category,
  STATUS,
  STATUS_LABELS,
} from "@/lib/constants";
import { shapeAppreciation } from "@/lib/appreciation-view";

/**
 * GET /api/appreciations/updates
 *
 * Returns the logged-in user's SENT appreciations whose STATUS changed
 * (moderated) since their last visit to "My Appreciations" (User.lastSeenStatusAt).
 * Each item includes the current status, the previous status is inferred from
 * the moderation, plus the recipient info, moderation reason, and when it
 * changed. The frontend uses this to render the notification bell + dropdown.
 *
 * This is a lightweight polling endpoint — the frontend polls it every ~30s.
 */
export async function GET(req: NextRequest) {
  // Require a signed-in user; reject if there's no valid token.
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;
  const me = auth.user!;

  // Load the timestamp of the user's last "seen" moment so we can find newer changes only.
  const fullUser = await db.user.findUnique({
    where: { id: me.id },
    select: { lastSeenStatusAt: true },
  });
  const since = fullUser?.lastSeenStatusAt ?? null;

  // Sent appreciations moderated since `since` (and not still pending —
  // pending means no change happened yet). For users who never visited, we
  // still only show things that actually got moderated (moderatedAt != null).
  const where: any = {
    senderId: me.id,
    status: { in: [STATUS.APPROVED, STATUS.REJECTED, STATUS.FLAGGED] },
    moderatedAt: { not: null },
  };
  if (since) {
    where.moderatedAt = { gt: since };
  }

  // Fetch up to 25 most-recently moderated appreciations for the notification dropdown.
  const rows = await db.appreciation.findMany({
    where,
    include: { sender: true, recipient: true, moderatedBy: true },
    orderBy: { moderatedAt: "desc" },
    take: 25,
  });

  // Shape each row and trim it down to only the fields the notification UI needs.
  const viewer = { id: me.id, isAdmin: me.role === "admin" };
  const updates = rows.map((r) => {
    const shaped = shapeAppreciation(r, viewer);
    return {
      id: shaped.id,
      message: shaped.message,
      category: shaped.category,
      categoryLabel:
        CATEGORY_LABELS[shaped.category as Category] ?? shaped.category,
      status: shaped.status,
      statusLabel: STATUS_LABELS[shaped.status as keyof typeof STATUS_LABELS] ?? shaped.status,
      moderationReason: shaped.moderationReason,
      moderatedAt: shaped.moderatedAt,
      recipient: shaped.recipient,
    };
  });

  return NextResponse.json({ updates, count: updates.length });
}
