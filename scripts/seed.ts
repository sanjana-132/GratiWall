import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const fullName = process.env.ADMIN_FULL_NAME?.trim() || "GratiWall Admin";

  if (!email || !password) {
    throw new Error(
      "Set ADMIN_EMAIL and ADMIN_PASSWORD in your local .env file before running the seed script.",
    );
  }
  if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters long.");
  }

  const existingAdmin = await db.user.findUnique({ where: { email } });
  if (existingAdmin) {
    if (existingAdmin.role !== "admin") {
      throw new Error("ADMIN_EMAIL is already used by a non-admin account.");
    }
    console.log(`Administrator already exists: ${email}. No changes made.`);
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  await db.user.create({
    data: {
      email,
      password: hashedPassword,
      fullName,
      role: "admin",
    },
  });

  console.log(`Administrator created: ${email}`);
  console.log("Keep your administrator password private and do not commit it.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
