import { PrismaClient } from '@prisma/client'

// In development, Next.js reloads files on every save. Storing the Prisma client
// on `globalThis` keeps a single connection pool alive across hot reloads so we
// don't exhaust the database with one new client per save.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// The shared Prisma client used everywhere in the app. Reuse the existing one
// from globalThis when available; otherwise create a new client.
export const db = globalForPrisma.prisma ?? new PrismaClient()

// In development only, remember this client on globalThis so the next reload reuses it.
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db