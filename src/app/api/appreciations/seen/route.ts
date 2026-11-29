import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

/**
 * POST /api/appreciations/seen
 *
 * Marks the logged-in user's "last seen" timestamp to NOW, so subsequent
 * calls to /api/appreciations/updates only return changes newer than this
 * moment. Called when the user visits "My Appreciations" or dismisses the
 * notification dropdown.
 */
export async function POST(req: NextRequest) {
  // Require a signed-in user; reject if there's no valid token.
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;
  const me = auth.user!;

  // Update the user's lastSeenStatusAt to "now" so future polling skips already-notified changes.
  await db.user.update({
    where: { id: me.id },
    data: { lastSeenStatusAt: new Date() },
  });

  return NextResponse.json({ ok: true });
}
