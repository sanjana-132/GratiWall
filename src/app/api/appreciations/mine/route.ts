import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { shapeAppreciation } from "@/lib/appreciation-view";

// GET /api/appreciations/mine — return all appreciations the logged-in user has sent or received (newest first).
export async function GET(req: NextRequest) {
  // Require a signed-in user; reject if there's no valid token.
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;
  const me = auth.user!;

  // Fetch sent and received appreciations in parallel, including the related people for display.
  const [sent, received] = await Promise.all([
    db.appreciation.findMany({
      where: { senderId: me.id },
      include: { sender: true, recipient: true, moderatedBy: true },
      orderBy: { createdAt: "desc" },
    }),
    db.appreciation.findMany({
      where: { recipientId: me.id },
      include: { sender: true, recipient: true, moderatedBy: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  // Shape each row for the viewer (admin sees more than a regular user; anonymous senders stay hidden unless admin).
  const viewer = { id: me.id, isAdmin: me.role === "admin" };
  return NextResponse.json({
    sent: sent.map((a) => shapeAppreciation(a, viewer)),
    received: received.map((a) => shapeAppreciation(a, viewer)),
  });
}
