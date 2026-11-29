import bcrypt from "bcryptjs";
import jwt, { JwtPayload } from "jsonwebtoken";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { Role, ROLES } from "@/lib/constants";

// Name of the httpOnly cookie that holds the signed-in user's JWT.
export const COOKIE_NAME = "gratiwall_token";

// Secret used to sign JWTs. Loaded from env so each environment has its own.
const SECRET = process.env.JWT_SECRET;
if (!SECRET) {
  throw new Error("JWT_SECRET is required. Set it in your local environment before starting GratiWall.");
}
// How long a signed-in session lasts before the user must sign in again.
const EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

// The data we pack into the JWT: identifies the user and carries their role + email.
export interface TokenPayload extends JwtPayload {
  sub: string; // user id
  role: Role;
  email: string;
}

/* ----------------------------- password hashing ---------------------------- */

// Hash a password so it's never stored in plain text in the database.
export async function hashPassword(plain: string): Promise<string> {
  // Generate a random "salt" so two identical passwords hash differently.
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plain, salt);
}

// Check a plain-text password against the stored hash (used at sign-in).
export async function verifyPassword(
  plain: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/* --------------------------------- JWT ------------------------------------- */

// Create a signed JWT for the given user that the browser will send back on every request.
export function signToken(payload: { sub: string; role: Role; email: string }) {
  return jwt.sign(payload, SECRET, { expiresIn: EXPIRES_IN });
}

// Decode and verify a JWT. Returns the user info if valid, or null if tampered/missing.
export function verifyToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, SECRET) as TokenPayload;
    // Reject tokens that don't carry a user id.
    if (!decoded || !decoded.sub) return null;
    return decoded;
  } catch {
    // Any verification failure (expired, bad signature, etc.) means "not logged in".
    return null;
  }
}

/* ------------------------------- cookie helpers ---------------------------- */

// Set the httpOnly auth cookie on the response so the browser stores the JWT securely.
export function setAuthCookie(res: NextResponse, token: string) {
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true, // JavaScript on the page can't read the cookie (XSS protection)
    secure: process.env.NODE_ENV === "production", // only sent over HTTPS in production
    sameSite: "lax", // mitigates CSRF while allowing top-level navigations
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

// Clear the auth cookie so the browser drops the JWT (used at sign-out).
export function clearAuthCookie(res: NextResponse) {
  res.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/* ---------------------------- request helpers ------------------------------ */

// Reads the token from the request cookie (or Authorization header fallback)
// and returns the token payload. Does NOT throw on missing/invalid.
export function getTokenFromRequest(req: NextRequest): TokenPayload | null {
  const cookieToken = req.cookies.get(COOKIE_NAME)?.value;
  const header = req.headers.get("authorization");
  // Accept "Bearer <token>" from the header as a fallback for sandboxed iframes where cookies are stripped.
  const headerToken = header?.startsWith("Bearer ") ? header.slice(7) : null;
  const token = cookieToken || headerToken;
  if (!token) return null;
  return verifyToken(token);
}

// Returns the current DB user for the request, or null.
export async function getUserFromRequest(
  req: NextRequest,
): Promise<{
  id: string;
  role: Role;
  email: string;
  fullName: string;
} | null> {
  const payload = getTokenFromRequest(req);
  if (!payload) return null;
  // Re-fetch the user from the DB so a deleted user can't keep using an old token.
  const user = await db.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, role: true, email: true, fullName: true },
  });
  if (!user) return null;
  return user as { id: string; role: Role; email: string; fullName: string };
}

// Require an authenticated user. Returns either the user or a 401 response.
export async function requireAuth(req: NextRequest) {
  const user = await getUserFromRequest(req);
  if (!user) {
    // No valid session — tell the caller the request is unauthorized.
    return {
      user: null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { user, error: null };
}

// Require an authenticated user with one of the allowed roles.
export async function requireRole(req: NextRequest, roles: Role[]) {
  const auth = await requireAuth(req);
  // If not signed in at all, surface the 401 from requireAuth.
  if (auth.error) return auth;
  // Signed in but not allowed for this role — respond with Forbidden.
  if (!roles.includes(auth.user!.role)) {
    return {
      user: null,
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return auth;
}

// Returns true if the given role is the admin role.
export function isAdmin(role: Role) {
  return role === ROLES.ADMIN;
}
