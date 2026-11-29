import { PublicUser, Role } from "@/lib/constants";

// A loose shape of a user row from the DB, so this helper can accept either
// the full Prisma User or any object that has the same fields.
type UserLike = {
  id: string;
  fullName: string;
  role: string;
  program?: string | null;
  yearOfStudy?: string | null;
  section?: string | null;
  department?: string | null;
  designation?: string | null;
  studentId?: string | null;
  facultyStaffId?: string | null;
};

// Convert a DB user row into the safe PublicUser shape (no email, no password)
// before sending it back to the browser.
export function toPublicUser(u: UserLike): PublicUser {
  return {
    id: u.id,
    fullName: u.fullName,
    role: u.role as Role,
    // Use null for any missing optional fields so the shape is always consistent.
    program: u.program ?? null,
    yearOfStudy: u.yearOfStudy ?? null,
    section: u.section ?? null,
    department: u.department ?? null,
    designation: u.designation ?? null,
    studentId: u.studentId ?? null,
    facultyStaffId: u.facultyStaffId ?? null,
  };
}

// A short display string for a recipient option (dropdown). No email.
export function recipientLabel(u: PublicUser): string {
  if (u.role === "student") {
    // Students: show program · year · section so two students with the same name can be told apart.
    const study = [u.program, u.yearOfStudy, u.section]
      .filter(Boolean)
      .join(" · ");
    return study ? `${u.fullName} — ${study}` : u.fullName;
  }
  // faculty / staff: show department · designation so the recipient is recognisable.
  const meta = [u.department, u.designation].filter(Boolean).join(" · ");
  return meta ? `${u.fullName} — ${meta}` : u.fullName;
}
