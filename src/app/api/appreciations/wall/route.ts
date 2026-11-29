import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { STATUS } from "@/lib/constants";
import { shapeAppreciation } from "@/lib/appreciation-view";

// Public wall — APPROVED appreciations only. Public, no auth required.
export async function GET(req: NextRequest) {
  // Fetch the most recent 200 approved appreciations, with sender and recipient info attached.
  const rows = await db.appreciation.findMany({
    where: { status: STATUS.APPROVED },
    include: { sender: true, recipient: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  // Public viewer: sender hidden when anonymous. viewer id is irrelevant.
  const items = rows.map((r) => shapeAppreciation(r, { id: "", isAdmin: false }));

  return NextResponse.json({ appreciations: items, total: items.length });
}
