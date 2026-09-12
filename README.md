# Techinika Auth Platform

Centralized authentication for the Techinika ecosystem. Handles sign-in, sign-up, password reset, and session status across the CMS dashboards (editorial-cms, org-cms) and the public blog.

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS 4 + CSS Variables
- **UI Components**: shadcn/ui (Radix UI primitives)
- **Database**: Supabase (Auth + PostgreSQL)
- **Email**: Comms worker (Amazon SES) — password reset emails sent from `no-reply@techinika.com`

## Environment Setup

Copy the example environment file and fill in your values:

```bash
cp .env.example .env
```

Required environment variables:

| Variable | Description |
|----------|-------------|
| `PROJECT_URL` | Supabase project URL |
| `ANON_KEY` | Supabase anon key |
| `SERVICE_KEY` | Supabase service role key (server-side only) |
| `NEXT_PUBLIC_BASE_URL` | Auth platform public URL (e.g., http://localhost:3000) |
| `NEXT_PUBLIC_COOKIE_DOMAIN` | Cookie domain shared across the ecosystem (e.g., `.techinika.com`) |
| `NEXT_PUBLIC_AUTHOR_DASHBOARD_URL` | Author dashboard base URL (editorial-cms) — used for post-login redirects |
| `NEXT_PUBLIC_ORG_DASHBOARD_URL` | Organization dashboard base URL (org-cms) — used for post-login redirects |
| `NEXT_PUBLIC_COMMS_WORKER_URL` | Comms worker URL for sending email (e.g. http://localhost:8789) |
| `WORKER_API_KEY` | Shared secret sent as `X-API-Key` to worker endpoints |

## Getting Started

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run start    # production server
npm run lint     # ESLint
```

## Pages

| Path | Description |
|------|-------------|
| `/` | Login |
| `/register` | Self-service account creation (role restricted to `manager` / `undecided`) |
| `/reset-password` | Request a password reset link |
| `/change-password` | Set a new password from a reset link |
| `/status` | Session/auth status page for cross-app debugging |

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/auth/login` | POST | Email + password sign-in; sets the shared session cookie |
| `/api/auth/register` | POST | Create a self-service account (role whitelist enforced server-side) |
| `/api/auth/logout` | POST | Clear the session cookie |
| `/api/auth/status` | GET/OPTIONS | Session status for cross-origin clients (CORS enabled) |
| `/api/auth/reset` | POST | Request a password reset email |
| `/api/auth/change-password` | POST | Change password using a reset token |
| `/api/user/me` | GET | Current user profile |
| `/api/user/role` | GET | Current user role (cross-app role lookup) |
| `/api/user/update` | POST | Update current user profile |

## Security

- **Rate limiting**: in-memory sliding-window limiter (10 req/min per IP, keyed on `x-forwarded-for`) on `login`, `register`, `reset`, and `change-password`.
- **Role whitelist**: self-service registration is limited to `manager` and `undecided` (`lib/roles.ts`); anything else is rejected server-side.
- **Open redirect protection**: post-login redirects only allow hosts from `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_AUTHOR_DASHBOARD_URL`, and `NEXT_PUBLIC_ORG_DASHBOARD_URL` (`lib/redirect.ts`).
- **Shared session cookie**: set with the shared cookie domain so all Techinika apps recognize the session; `SameSite=None; Secure` in production.
- **CORS**: `/api/auth/status` and login allow the CMS dashboard origins with credentials.
- **Security headers**: `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `X-XSS-Protection`, and `poweredByHeader: false` in `next.config.ts`.
- **Email escaping**: all user-supplied values in password-reset emails are HTML-escaped.

## Related Apps

- `techinika-blog` — public platform (ports 3003)
- `pay` — invoice payment portal (port 3004)
- `editorial-cms` — author dashboard (port 3001)
- `org-cms` — organization dashboard (port 3002)
- `techinika-workers` — Cloudflare workers (ai: 8788, comms: 8789, uploads: 8790, api: 8787)

## License

Private - All rights reserved
