import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import {
  CATEGORY_RULES,
  Category,
  STATUS,
} from "@/lib/constants";

// POST /api/appreciations — submit a new appreciation from the logged-in user to another person (starts in PENDING status).
export async function POST(req: NextRequest) {
  // Require a signed-in user; reject if there's no valid token.
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;
  const me = auth.user!;

  // Try to read the JSON body the browser sent; if it isn't valid JSON, reject the request.
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Pull the recipient, message, category, and anonymous flag from the request body.
  const recipientId = String(body?.recipientId || "");
  const message = String(body?.message || "").trim();
  const category = String(body?.category || "") as Category;
  const isAnonymous = Boolean(body?.isAnonymous);

  // --- basic validation ---
  // A recipient is required.
  if (!recipientId)
    return NextResponse.json({ error: "Recipient is required" }, { status: 400 });
  // The message can't be empty.
  if (!message)
    return NextResponse.json({ error: "Message is required" }, { status: 400 });
  // Cap the message length so the wall stays readable.
  if (message.length > 2000)
    return NextResponse.json({ error: "Message is too long (max 2000 chars)" }, { status: 400 });
  // The category must be one of the known appreciation categories.
  if (!CATEGORY_RULES[category])
    return NextResponse.json({ error: "Invalid category" }, { status: 400 });

  const rule = CATEGORY_RULES[category];

  // --- backend role authorization: sender must be allowed for this category ---
  if (!rule.senderRoles.includes(me.role as any)) {
    return NextResponse.json(
      { error: "You are not allowed to use this appreciation category" },
      { status: 403 },
    );
  }

  // --- fetch recipient + independently validate role matches category ---
  const recipient = await db.user.findUnique({ where: { id: recipientId } });
  if (!recipient)
    return NextResponse.json({ error: "Recipient not found" }, { status: 404 });
  // The recipient's role must match what this category allows (e.g. faculty-to-student can't target faculty).
  if (recipient.role !== rule.recipientRole) {
    return NextResponse.json(
      { error: "Recipient does not match the selected category" },
      { status: 400 },
    );
  }

  // --- prevent self-appreciation ---
  if (recipient.id === me.id) {
    return NextResponse.json(
      { error: "You cannot appreciate yourself" },
      { status: 400 },
    );
  }

  // Save the appreciation with status PENDING so an admin can review it before it goes live on the wall.
  const appreciation = await db.appreciation.create({
    data: {
      senderId: me.id,
      recipientId: recipient.id,
      message,
      category,
      isAnonymous,
      status: STATUS.PENDING,
    },
    include: {
      sender: true,
      recipient: true,
    },
  });

  return NextResponse.json({ appreciation }, { status: 201 });
}
