import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { setAuthCookie, signToken, verifyPassword } from "@/lib/auth";
import { Role } from "@/lib/constants";
import { toPublicUser } from "@/lib/serializers";

// POST /api/auth/login — sign a user in with email + password and return their profile.
export async function POST(req: NextRequest) {
  // Try to read the JSON body the browser sent; if it isn't valid JSON, reject the request.
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Pull the email (lowercased) and password from the request body.
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");

  // Reject the request if either field is missing.
  if (!email || !password)
    return NextResponse.json({ error: "Email and password are required" }, { status: 400 });

  // Look up the user by email in the database.
  const user = await db.user.findUnique({ where: { email } });
  if (!user)
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });

  // Compare the submitted password against the stored hash; same error if it doesn't match.
  const ok = await verifyPassword(password, user.password);
  if (!ok)
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });

  // Create a signed login token containing the user id, role, and email.
  const token = signToken({ sub: user.id, role: user.role as Role, email: user.email });
  // Return the token in the body too. The httpOnly cookie is still set (best
  // for security when the browser allows it), but inside sandboxed/cross-origin
  // preview iframes the cookie may not be sent on XHR subrequests. The frontend
  // stores this token in localStorage and sends it via the Authorization
  // header as a fallback. The backend's getTokenFromRequest accepts either.
  // Include the user's own email here (they're viewing their own data).
  const res = NextResponse.json({ user: { ...toPublicUser(user), email: user.email }, token });
  setAuthCookie(res, token);
  return res;
}
