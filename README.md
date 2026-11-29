# GratiWall — Campus Appreciation & Recognition Platform

GratiWall is a web application for a university community to share appreciation messages with students, faculty, and staff. Messages can be submitted anonymously, reviewed by administrators, and displayed on a public appreciation wall after approval.

## Features

- Account registration and login for students, faculty, and staff
- Role-based access for users and administrators
- Appreciation submissions, including anonymous submissions
- Admin moderation to approve, reject, or flag submissions
- Public wall showing approved appreciation messages
- Personal appreciation history and notifications
- Admin dashboard with user management and basic analytics
- Optional email notifications through SMTP

## Technology stack

- **Frontend:** Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui
- **Backend:** Next.js API routes
- **Database:** SQLite with Prisma ORM
- **Authentication:** JWT in an HTTP-only cookie and bcrypt password hashing
- **UI and state:** Zustand, Axios, Recharts, Framer Motion
- **Email:** Nodemailer (optional SMTP configuration)

## Prerequisites

- [Bun](https://bun.sh/) installed
- Git installed

## Run locally

1. Clone the repository and enter the project folder:

   ```bash
   git clone https://github.com/YOUR-USERNAME/GratiWall.git
   cd GratiWall
   ```

2. Install dependencies:

   ```bash
   bun install
   ```

3. Create your local environment file:

   ```bash
   cp .env.example .env
   ```

4. Edit `.env`. Set a unique `JWT_SECRET` (you can generate one with `openssl rand -base64 32`) and choose a strong `ADMIN_PASSWORD`. Do not commit `.env`.

5. Generate the Prisma client and create the local SQLite database:

   ```bash
   bun run db:generate
   bun run db:push
   ```

6. Create the initial administrator account:

   ```bash
   bun run db:seed
   ```

7. Start the development server:

   ```bash
   bun run dev
   ```

8. Open [http://localhost:3000](http://localhost:3000).

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLite database location |
| `JWT_SECRET` | Secret used to sign and verify login tokens |
| `JWT_EXPIRES_IN` | Login token lifetime (default: `7d`) |
| `UNIVERSITY_EMAIL_DOMAIN` | Allowed email domain for registration (default: `woxsen.edu.in`) |
| `ADMIN_EMAIL` | Email address for the initial administrator |
| `ADMIN_PASSWORD` | Password for the initial administrator; set a strong value locally |
| `ADMIN_FULL_NAME` | Display name for the initial administrator |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional outgoing email configuration |

The seed script creates only the administrator account. It does not create shared sample accounts or publish default passwords.

## Useful commands

```bash
bun run dev          # Start the development server
bun run lint         # Run ESLint
bun run db:generate  # Generate Prisma client
bun run db:push      # Apply the Prisma schema to the local database
bun run db:seed      # Create the initial administrator account
bun run build        # Build the application
```

## Security notes

- Never commit `.env`, database files, real user records, passwords, tokens, or private keys.
- Use a unique, strong `JWT_SECRET` and a strong administrator password.
- The default registration domain is `woxsen.edu.in`; change it only when you intentionally want to support another community.
- Use fictional test accounts and data when demonstrating the project publicly.
- SQLite is configured for local development in this project. Choose and configure a persistent database appropriate to your deployment environment before hosting it for real users.

## Project status

This repository contains the application source code. Deployment, production database hosting, and production email delivery require separate configuration.
