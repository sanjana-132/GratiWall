import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUserFromRequest, hashPassword, verifyPassword } from "@/lib/auth";

// POST /api/auth/change-password
// Body: { currentPassword, newPassword }
// Requires the user to be signed in and to know their current password.
export async function POST(req: NextRequest) {
  // Require a signed-in user; reject with 401 if there's no valid token.
  const me = await getUserFromRequest(req);
  if (!me)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Try to read the JSON body the browser sent; if it isn't valid JSON, reject the request.
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Pull the current and new passwords from the request body.
  const currentPassword = String(body?.currentPassword || "");
  const newPassword = String(body?.newPassword || "");

  // Both passwords must be supplied.
  if (!currentPassword || !newPassword)
    return NextResponse.json({ error: "Both passwords are required" }, { status: 400 });

  // The new password must still meet the minimum length rule.
  if (newPassword.length < 8)
    return NextResponse.json({ error: "New password must be at least 8 characters" }, { status: 400 });

  // The new password can't be the same as the current one.
  if (currentPassword === newPassword)
    return NextResponse.json({ error: "New password must be different from your current password" }, { status: 400 });

  // Reload the user from the database so we have the stored password hash to compare against.
  const user = await db.user.findUnique({ where: { id: me.id } });
  if (!user)
    return NextResponse.json({ error: "Account not found" }, { status: 404 });

  // Verify the supplied current password matches the stored hash; reject if not.
  const ok = await verifyPassword(currentPassword, user.password);
  if (!ok)
    return NextResponse.json({ error: "Your current password is incorrect" }, { status: 401 });

  // Hash the new password and save it, replacing the old one.
  const hashed = await hashPassword(newPassword);
  await db.user.update({
    where: { id: user.id },
    data: { password: hashed },
  });

  return NextResponse.json({ ok: true });
}
