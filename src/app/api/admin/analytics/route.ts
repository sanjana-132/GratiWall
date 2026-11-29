import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ROLES, STATUS } from "@/lib/constants";

// GET /api/admin/analytics — admin-only aggregate stats on approved appreciations (totals, breakdowns, top recipients, over-time series).
export async function GET(req: NextRequest) {
  // Restrict this endpoint to admins only; reject everyone else.
  const auth = await requireRole(req, [ROLES.ADMIN]);
  if (auth.error) return auth.error;

  // APPROVED appreciations only, with recipient (for dept/program attribution).
  const rows = await db.appreciation.findMany({
    where: { status: STATUS.APPROVED },
    include: { recipient: true },
    orderBy: { createdAt: "asc" },
  });

  const totalApproved = rows.length;

  // 1. Per department/program — use the recipient's actual stored value.
  const perLabel = new Map<string, number>();
  // 2. Per category
  const perCategory = new Map<string, number>();
  // 3. Top recipients
  const topRecipients = new Map<
    string,
    { recipientId: string; fullName: string; role: string; count: number }
  >();
  // 4. Over time (by day)
  const overTime = new Map<string, number>();

  // Walk every approved appreciation once and tally it into the four maps above.
  for (const r of rows) {
    const recipient = r.recipient;
    // dept/program label
    // Students are grouped by program; faculty/staff are grouped by department.
    let label: string;
    if (recipient.role === "student") {
      label = recipient.program || "Unspecified Program";
    } else {
      label = recipient.department || "Unspecified Department";
    }
    perLabel.set(label, (perLabel.get(label) || 0) + 1);

    // category
    perCategory.set(r.category, (perCategory.get(r.category) || 0) + 1);

    // top recipients
    // Count how many approved appreciations each recipient has received.
    const key = recipient.id;
    const existing = topRecipients.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      topRecipients.set(key, {
        recipientId: recipient.id,
        fullName: recipient.fullName,
        role: recipient.role,
        count: 1,
      });
    }

    // over time
    // Bucket the appreciation into a YYYY-MM-DD day for the over-time chart.
    const d = new Date(r.createdAt);
    const day = d.toISOString().slice(0, 10); // YYYY-MM-DD
    overTime.set(day, (overTime.get(day) || 0) + 1);
  }

  // Convert the per-department/program map to an array sorted by count (most first).
  const perLabelArr = Array.from(perLabel.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

  // Convert the per-category map to an array.
  const perCategoryArr = Array.from(perCategory.entries()).map(([category, count]) => ({
    category,
    count,
  }));

  // Top 10 recipients by received count, highest first.
  const topRecipientsArr = Array.from(topRecipients.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  // Over-time series sorted chronologically so the chart renders left-to-right.
  const overTimeArr = Array.from(overTime.entries())
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return NextResponse.json({
    totalApproved,
    perDepartmentOrProgram: perLabelArr,
    perCategory: perCategoryArr,
    topRecipients: topRecipientsArr,
    overTime: overTimeArr,
  });
}
