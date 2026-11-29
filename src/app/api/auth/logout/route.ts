import { NextResponse } from "next/server";
import { clearAuthCookie } from "@/lib/auth";

// POST /api/auth/logout — clear the login cookie so the user is signed out.
export async function POST() {
  const res = NextResponse.json({ ok: true });
  clearAuthCookie(res);
  return res;
}
