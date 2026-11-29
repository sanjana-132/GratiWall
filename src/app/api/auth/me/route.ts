import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
import { toPublicUser } from "@/lib/serializers";
import {
  PROGRAM_OPTIONS,
  SECTION_OPTIONS,
  STAFF_DEPARTMENT_OPTIONS,
  YEAR_OPTIONS,
} from "@/lib/constants";

// GET /api/auth/me — return the currently logged-in user's full profile, or null if not signed in.
export async function GET(req: NextRequest) {
  // Read the signed-in user from the request token; if there is none, return null (no error).
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ user: null });
  // Reload the user from the database so we have the latest stored profile fields.
  const full = await db.user.findUnique({ where: { id: user.id } });
  if (!full) return NextResponse.json({ user: null });
  // The me endpoint returns the user's OWN data, so it's safe to include email.
  return NextResponse.json({ user: { ...toPublicUser(full), email: full.email } });
}

// PATCH /api/auth/me — update the logged-in user's profile (name + role-
// specific fields). Email and role are NOT editable here.
export async function PATCH(req: NextRequest) {
  // Require a signed-in user; reject with 401 if there's no valid token.
  const user = await getUserFromRequest(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Try to read the JSON body the browser sent; if it isn't valid JSON, reject the request.
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Name is always required and cannot be blanked out.
  const fullName = String(body?.fullName || "").trim();
  if (!fullName)
    return NextResponse.json({ error: "Full name is required" }, { status: 400 });

  // Start building the update with the new name; role-specific fields are added below.
  const data: any = { fullName };

  // Role-specific fields with the same validation rules as registration.
  if (user.role === "student") {
    // Each student field below is only updated if the client actually sent it.
    if (body?.studentId !== undefined) {
      const studentId = String(body.studentId).trim();
      if (!studentId)
        return NextResponse.json({ error: "Student ID is required" }, { status: 400 });
      data.studentId = studentId;
    }
    if (body?.program !== undefined) {
      // Make sure the program is one of the allowed options.
      const program = String(body.program).trim();
      if (!PROGRAM_OPTIONS.includes(program as any))
        return NextResponse.json({ error: "Invalid program" }, { status: 400 });
      data.program = program;
    }
    if (body?.yearOfStudy !== undefined) {
      // Make sure the year of study is one of the allowed options.
      const yearOfStudy = String(body.yearOfStudy).trim();
      if (!YEAR_OPTIONS.includes(yearOfStudy as any))
        return NextResponse.json({ error: "Invalid year of study" }, { status: 400 });
      data.yearOfStudy = yearOfStudy;
    }
    if (body?.section !== undefined) {
      // Make sure the section is one of the allowed options.
      const section = String(body.section).trim();
      if (!SECTION_OPTIONS.includes(section as any))
        return NextResponse.json({ error: "Invalid section" }, { status: 400 });
      data.section = section;
    }
  } else if (user.role === "faculty" || user.role === "staff") {
    if (body?.department !== undefined) {
      const department = String(body.department).trim();
      if (!department)
        return NextResponse.json({ error: "Department is required" }, { status: 400 });
      // Staff department must be from the fixed list; faculty is free text.
      if (user.role === "staff" && !STAFF_DEPARTMENT_OPTIONS.includes(department as any))
        return NextResponse.json({ error: "Invalid department/unit" }, { status: 400 });
      data.department = department;
    }
    if (body?.designation !== undefined) {
      const designation = String(body.designation).trim();
      if (!designation)
        return NextResponse.json({ error: "Designation is required" }, { status: 400 });
      data.designation = designation;
    }
    if (body?.facultyStaffId !== undefined) {
      // Faculty/staff ID is optional; allow setting it back to null by sending an empty value.
      const facultyStaffId = body.facultyStaffId ? String(body.facultyStaffId).trim() : null;
      data.facultyStaffId = facultyStaffId;
    }
  }

  // Save the updated profile to the database.
  const updated = await db.user.update({
    where: { id: user.id },
    data,
  });

  return NextResponse.json({ user: { ...toPublicUser(updated), email: updated.email } });
}
