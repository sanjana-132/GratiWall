// Shared domain constants for GratiWall.
// Used by both the backend (validation/authorization) and the frontend (forms/filtering).

// The four kinds of users in the app, as stored in the database.
export const ROLES = {
  STUDENT: "student",
  FACULTY: "faculty",
  STAFF: "staff",
  ADMIN: "admin",
} as const;

// A single value chosen from the four roles above.
export type Role = (typeof ROLES)[keyof typeof ROLES];

// Friendly display labels for each role, shown in the UI (badges, headings).
export const ROLE_LABELS: Record<Role, string> = {
  student: "Student",
  faculty: "Faculty",
  staff: "Staff",
  admin: "Admin",
};

// Appreciation categories
export const CATEGORIES = {
  STUDENT_TO_FACULTY: "student-to-faculty",
  FACULTY_TO_STUDENT: "faculty-to-student",
  PEER_TO_PEER: "peer-to-peer",
  STAFF_APPRECIATION: "staff-appreciation",
} as const;

// A single appreciation category value, chosen from the four above.
export type Category = (typeof CATEGORIES)[keyof typeof CATEGORIES];

// Human-friendly labels for each category, shown in dropdowns and badges.
export const CATEGORY_LABELS: Record<Category, string> = {
  "student-to-faculty": "Student → Faculty",
  "faculty-to-student": "Faculty → Student",
  "peer-to-peer": "Peer → Peer",
  "staff-appreciation": "Staff Appreciation",
};

// Short helper text shown under each category in the submit form.
export const CATEGORY_DESCRIPTIONS: Record<Category, string> = {
  "student-to-faculty": "Appreciate a faculty member",
  "faculty-to-student": "Appreciate a student",
  "peer-to-peer": "Appreciate a fellow student",
  "staff-appreciation": "Appreciate a staff member",
};

// Who is allowed to SEND each category, and which recipient role the category targets.
// Backend enforces both. Frontend uses this to build the category list + recipient filtering.
export const CATEGORY_RULES: Record<
  Category,
  { senderRoles: Role[]; recipientRole: Role; excludeSelf: boolean }
> = {
  "student-to-faculty": {
    senderRoles: ["student"],
    recipientRole: "faculty",
    excludeSelf: true,
  },
  "faculty-to-student": {
    senderRoles: ["faculty"],
    recipientRole: "student",
    excludeSelf: true,
  },
  "peer-to-peer": {
    senderRoles: ["student"],
    recipientRole: "student",
    excludeSelf: true,
  },
  "staff-appreciation": {
    senderRoles: ["student", "faculty", "staff"],
    recipientRole: "staff",
    excludeSelf: true,
  },
};

// Categories available to a given sender role (for the submit dropdown).
// Returns the list a user is allowed to choose from based on who they are.
export function categoriesForRole(role: Role): Category[] {
  return (Object.keys(CATEGORY_RULES) as Category[]).filter((c) =>
    CATEGORY_RULES[c].senderRoles.includes(role),
  );
}

// The list of programs a student can pick from on the registration form.
export const PROGRAM_OPTIONS = [
  "B.Tech",
  "B.Des",
  "BBA",
  "BBA-LLB",
  "B.Arch",
  "MBA",
  "B.Sc",
  "M.Sc",
  "B.Com",
  "B.A.",
  "B.A. (Hons.)",
  "B.Pharm",
  "M.Tech",
  "LL.M",
  "Ph.D.",
  "Other",
] as const;

// The year-of-study options a student can pick from on the registration form.
export const YEAR_OPTIONS = ["1st Year", "2nd Year", "3rd Year", "4th Year", "5th Year"] as const;

// The section (class group) options a student can pick from on the registration form.
export const SECTION_OPTIONS = ["A", "B", "C", "D", "E"] as const;

// Staff department/unit options (also used for faculty department free text? No — faculty
// uses free-text department/school. Staff uses this fixed list.)
export const STAFF_DEPARTMENT_OPTIONS = [
  "Administration",
  "Admissions",
  "Finance",
  "Human Resources",
  "IT / Technology",
  "Library",
  "Student Affairs",
  "Campus Facilities",
  "Security",
  "Transport",
  "Hospitality / Dining",
  "Other",
] as const;

// Moderation statuses — the stages an appreciation goes through after submission.
export const STATUS = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  FLAGGED: "flagged",
} as const;

// A single moderation status value, chosen from the four above.
export type Status = (typeof STATUS)[keyof typeof STATUS];

// Friendly labels for each moderation status, shown as colored badges in the UI.
export const STATUS_LABELS: Record<Status, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  flagged: "Flagged",
};

// Valid moderation transitions.
// pending -> approved | rejected | flagged
// flagged -> approved | rejected
// (approved/rejected are terminal)
export const VALID_TRANSITIONS: Record<Status, Status[]> = {
  pending: ["approved", "rejected", "flagged"],
  flagged: ["approved", "rejected"],
  approved: [],
  rejected: [],
};

// Returns true only if the admin is allowed to move an appreciation from one status to another.
export function isValidTransition(from: Status, to: Status): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

// Public safe user shape (no email, no password). Used for recipient lists,
// wall, and the account page. studentId / facultyStaffId are included so users
// can view/edit their own ID on the account page; they are NOT shown on the
// recipient dropdown or wall.
export interface PublicUser {
  id: string;
  fullName: string;
  role: Role;
  program?: string | null;
  yearOfStudy?: string | null;
  section?: string | null;
  department?: string | null;
  designation?: string | null;
  studentId?: string | null;
  facultyStaffId?: string | null;
}

// University email domain, read from env. Falls back to the spec default.
export function universityEmailDomain(): string {
  return (
    process.env.UNIVERSITY_EMAIL_DOMAIN?.trim().toLowerCase() || "woxsen.edu.in"
  );
}

// Returns true if the email ends with the Woxsen University domain (e.g. name@woxsen.edu.in).
export function isUniversityEmail(email: string): boolean {
  // Compare the lowercased email against the configured university domain.
  const domain = universityEmailDomain();
  return email.trim().toLowerCase().endsWith("@" + domain);
}
