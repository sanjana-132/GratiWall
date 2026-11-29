import { PublicUser, Role } from "@/lib/constants";
import { toPublicUser } from "@/lib/serializers";

// Minimal shape of a user row as it comes back from Prisma (used by shapeAppreciation).
type UserRow = {
  id: string;
  fullName: string;
  role: string;
  email?: string;
  program?: string | null;
  yearOfStudy?: string | null;
  section?: string | null;
  department?: string | null;
  designation?: string | null;
};

// Minimal shape of an appreciation row plus its related sender / recipient / moderator.
type AppreciationRow = {
  id: string;
  message: string;
  category: string;
  isAnonymous: boolean;
  status: string;
  createdAt: Date | string;
  moderatedAt?: Date | string | null;
  moderationReason?: string | null;
  sender: UserRow | null;
  recipient: UserRow;
  moderatedBy?: UserRow | null;
};

// The appreciation shape sent to the browser. Dates are ISO strings (JSON-safe)
// and the sender is hidden when the post is anonymous (see shapeAppreciation).
export interface AppreciationView {
  id: string;
  message: string;
  category: string;
  isAnonymous: boolean;
  status: string;
  createdAt: string;
  moderatedAt?: string | null;
  moderationReason?: string | null;
  sender: PublicUser | null;
  recipient: PublicUser;
  moderatedBy?: { id: string; fullName: string } | null;
}

/**
 * Shape an appreciation for a given viewer.
 *  - recipient is always visible (PublicUser).
 *  - sender is hidden (null) when the post is anonymous UNLESS the viewer is
 *    the sender themselves OR the viewer is an admin (moderation needs truth).
 */
export function shapeAppreciation(
  row: AppreciationRow,
  viewer: { id: string; isAdmin: boolean },
): AppreciationView {
  // Check whether the person looking at this appreciation is the one who sent it.
  const viewerIsSender = row.sender ? row.sender.id === viewer.id : false;
  // Show the sender only when there is one AND the post isn't anonymous,
  // OR the viewer is the sender themselves, OR the viewer is an admin.
  const showSender =
    !!row.sender && (!row.isAnonymous || viewerIsSender || viewer.isAdmin);

  return {
    id: row.id,
    message: row.message,
    category: row.category,
    isAnonymous: row.isAnonymous,
    status: row.status,
    // Convert dates to ISO strings so the JSON response is timezone-safe.
    createdAt: new Date(row.createdAt).toISOString(),
    moderatedAt: row.moderatedAt ? new Date(row.moderatedAt).toISOString() : null,
    moderationReason: row.moderationReason ?? null,
    // Sender becomes null when the post should be anonymous to this viewer.
    sender: showSender ? toPublicUser(row.sender!) : null,
    recipient: toPublicUser(row.recipient),
    // Only expose the moderator's id and name (no email/role).
    moderatedBy: row.moderatedBy
      ? { id: row.moderatedBy.id, fullName: row.moderatedBy.fullName }
      : null,
  };
}
