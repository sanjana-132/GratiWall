import { NextResponse } from "next/server";

// GET /api — basic health-check endpoint so we can confirm the API server is up.
export async function GET() {
  return NextResponse.json({ message: "Hello, world!" });
}