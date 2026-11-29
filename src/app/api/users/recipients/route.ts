import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import {
  CATEGORY_RULES,
  Category,
  ROLES,
} from "@/lib/constants";
import { toPublicUser } from "@/lib/serializers";

// GET /api/users/recipients — list the people the logged-in user can appreciate for a given category (with optional search).
export async function GET(req: NextRequest) {
  // Require a signed-in user; reject if there's no valid token.
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;

  const me = auth.user!;
  // Read the URL query string for the category (required) and search (optional).
  const url = new URL(req.url);
  const category = url.searchParams.get("category") as Category | null;
  const search = (url.searchParams.get("search") || "").trim();

  // The category must be one of the known appreciation categories.
  if (!category || !CATEGORY_RULES[category]) {
    return NextResponse.json({ error: "Invalid category" }, { status: 400 });
  }

  const rule = CATEGORY_RULES[category];

  // Backend role authorization: sender's role must be allowed for this category.
  if (!rule.senderRoles.includes(me.role as any)) {
    return NextResponse.json(
      { error: "You are not allowed to use this appreciation category" },
      { status: 403 },
    );
  }

  // Build the database query: only the recipient role for this category, never the user themself.
  const where: any = {
    role: rule.recipientRole,
    id: { not: me.id }, // exclude self
  };

  // If a search term was sent, match it against any of these profile fields.
  if (search) {
    where.OR = [
      { fullName: { contains: search } },
      { studentId: { contains: search } },
      { facultyStaffId: { contains: search } },
      { department: { contains: search } },
      { designation: { contains: search } },
      { program: { contains: search } },
    ];
  }

  // Fetch up to 100 matching users, ordered alphabetically by name.
  const users = await db.user.findMany({
    where,
    orderBy: { fullName: "asc" },
    take: 100,
  });

  // Return the list with sensitive fields stripped out by toPublicUser.
  return NextResponse.json({ recipients: users.map(toPublicUser) });
}
