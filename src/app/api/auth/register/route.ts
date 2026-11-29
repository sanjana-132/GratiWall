import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  hashPassword,
  setAuthCookie,
  signToken,
} from "@/lib/auth";
import {
  isUniversityEmail,
  PROGRAM_OPTIONS,
  Role,
  ROLES,
  SECTION_OPTIONS,
  STAFF_DEPARTMENT_OPTIONS,
  YEAR_OPTIONS,
} from "@/lib/constants";
import { toPublicUser } from "@/lib/serializers";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/auth/register — create a new student/faculty/staff account using a Woxsen email and a password.
export async function POST(req: NextRequest) {
  // Try to read the JSON body the browser sent; if it isn't valid JSON, reject the request.
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Pull the four core fields out of the request body.
  const fullName = String(body?.fullName || "").trim();
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");
  const role = String(body?.role || "") as Role;

  // --- base validation ---
  // Make sure a full name was provided.
  if (!fullName) return NextResponse.json({ error: "Full name is required" }, { status: 400 });
  // Make sure the email looks like a real email address.
  if (!EMAIL_RE.test(email))
    return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
  // Make sure the email ends with @woxsen.edu.in (only university members can register).
  if (!isUniversityEmail(email)) {
    return NextResponse.json(
      {
        error: `Registration is only allowed for @${process.env.UNIVERSITY_EMAIL_DOMAIN || "woxsen.edu.in"} university emails`,
      },
      { status: 400 },
    );
  }
  // Enforce a minimum password length of 8 characters.
  if (password.length < 8)
    return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });

  // Admin must NOT be publicly selectable during registration.
  if (role === ROLES.ADMIN)
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  // Only student, faculty, and staff roles can self-register.
  if (![ROLES.STUDENT, ROLES.FACULTY, ROLES.STAFF].includes(role as Role))
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });

  // --- role-specific validation ---
  // Start building the user record that will be saved to the database.
  const data: any = {
    email,
    fullName,
    role,
    password: "", // set below after hashing
  };

  // Students must provide an ID, program, year, and section — all from fixed lists.
  if (role === ROLES.STUDENT) {
    const studentId = String(body?.studentId || "").trim();
    const program = String(body?.program || "").trim();
    const yearOfStudy = String(body?.yearOfStudy || "").trim();
    const section = String(body?.section || "").trim();
    if (!studentId) return NextResponse.json({ error: "Student ID is required" }, { status: 400 });
    if (!PROGRAM_OPTIONS.includes(program as any))
      return NextResponse.json({ error: "Invalid program" }, { status: 400 });
    if (!YEAR_OPTIONS.includes(yearOfStudy as any))
      return NextResponse.json({ error: "Invalid year of study" }, { status: 400 });
    if (!SECTION_OPTIONS.includes(section as any))
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
    data.studentId = studentId;
    data.program = program;
    data.yearOfStudy = yearOfStudy;
    data.section = section;
  } else if (role === ROLES.FACULTY) {
    // Faculty provide free-text department and designation; facultyStaffId is optional.
    const department = String(body?.department || "").trim();
    const designation = String(body?.designation || "").trim();
    const facultyStaffId = body?.facultyStaffId ? String(body.facultyStaffId).trim() : null;
    if (!department) return NextResponse.json({ error: "Department/School is required" }, { status: 400 });
    if (!designation) return NextResponse.json({ error: "Designation is required" }, { status: 400 });
    data.department = department;
    data.designation = designation;
    data.facultyStaffId = facultyStaffId;
  } else if (role === ROLES.STAFF) {
    // Staff must pick a department from the fixed list; designation is free text.
    const department = String(body?.department || "").trim();
    const designation = String(body?.designation || "").trim();
    const facultyStaffId = body?.facultyStaffId ? String(body.facultyStaffId).trim() : null;
    if (!STAFF_DEPARTMENT_OPTIONS.includes(department as any))
      return NextResponse.json({ error: "Invalid department/unit" }, { status: 400 });
    if (!designation) return NextResponse.json({ error: "Designation is required" }, { status: 400 });
    data.department = department;
    data.designation = designation;
    data.facultyStaffId = facultyStaffId;
  }

  // --- uniqueness ---
  // Reject the request if an account with this email already exists.
  const existing = await db.user.findUnique({ where: { email } });
  if (existing)
    return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });

  // --- persist ---
  // Hash the password for safe storage, then create the user record in the database.
  data.password = await hashPassword(password);
  const user = await db.user.create({ data });

  // Create a signed login token and attach it as an httpOnly cookie.
  const token = signToken({ sub: user.id, role: user.role as Role, email: user.email });
  // See login route for why the token is also returned in the body.
  const res = NextResponse.json(
    { user: { ...toPublicUser(user), email: user.email }, token },
    { status: 201 },
  );
  setAuthCookie(res, token);
  return res;
}
