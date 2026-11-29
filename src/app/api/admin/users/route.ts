import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";

// GET /api/admin/users — admin-only list of every registered user with their full profile (including email for account management).
export async function GET(req: NextRequest) {
  // Restrict this endpoint to admins only; reject everyone else.
  const auth = await requireRole(req, [ROLES.ADMIN]);
  if (auth.error) return auth.error;

  // Fetch every user, newest first, selecting only the profile fields the admin UI needs.
  const users = await db.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      studentId: true,
      program: true,
      yearOfStudy: true,
      section: true,
      facultyStaffId: true,
      department: true,
      designation: true,
      createdAt: true,
    },
  });

  // Admin-only view — include email for account management.
  // Return the list with the createdAt Date converted to an ISO string so JSON serialization is safe.
  return NextResponse.json({
    users: users.map((u) => ({
      ...u,
      createdAt: new Date(u.createdAt).toISOString(),
    })),
  });
}
