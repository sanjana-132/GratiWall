import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ROLES, Status } from "@/lib/constants";
import { shapeAppreciation } from "@/lib/appreciation-view";

// GET /api/admin/appreciations — admin-only list of all appreciations, optionally filtered by status (defaults to pending).
export async function GET(req: NextRequest) {
  // Restrict this endpoint to admins only; reject everyone else.
  const auth = await requireRole(req, [ROLES.ADMIN]);
  if (auth.error) return auth.error;
  const me = auth.user!;

  // Read the status filter from the URL (defaults to "pending"); "all" returns everything.
  const url = new URL(req.url);
  const statusParam = (url.searchParams.get("status") || "pending") as
    | "pending"
    | "flagged"
    | "approved"
    | "rejected"
    | "all";

  // Build the database filter: an empty object means "no status filter" (show all).
  const where: any =
    statusParam === "all" ? {} : { status: statusParam as Status };

  // Fetch up to 500 appreciations newest-first, with sender/recipient/moderator info attached.
  const rows = await db.appreciation.findMany({
    where,
    include: { sender: true, recipient: true, moderatedBy: true },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  // Shape for an admin viewer so the admin can see the real sender even when anonymous.
  const viewer = { id: me.id, isAdmin: true };
  return NextResponse.json({
    appreciations: rows.map((a) => shapeAppreciation(a, viewer)),
  });
}
