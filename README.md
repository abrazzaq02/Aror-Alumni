# Aror Alumni

**One University. Countless Connections.**

Student management and alumni networking platform for Aror University of Art, Architecture, Design & Heritage, Sukkur. Enrolled students live in **Family**, confirmed graduates in **Alumni**, both organised as batch → program → people. Only `@aror.edu.pk` email holders can register, and an admin verifies each account.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui · Lucide · Supabase (Postgres, Auth, Storage, Realtime) · Vercel

---

## Features

| Area | What it does |
|---|---|
| **Auth** | Login (remember me, forgot password) and a 3-step registration: details → 6-digit email OTP → password. The `@aror.edu.pk` domain is validated in the browser, in server actions **and** by a database trigger on `auth.users`. |
| **Security** | Passwords are hashed by Supabase Auth. OTPs expire after 10 minutes. There are database-backed rate limits on OTP sends, OTP checks, logins and password resets, and duplicate registrations are blocked. RLS is on every table, column-level grants apply, and admin checks run in Postgres. |
| **Profiles** | Onboarding wizard, avatar upload (Supabase Storage), edit profile, public profile pages. |
| **Family** | Enrolled students by batch → program, with counts, filters and search. Any verified member can open a student's profile; email, phone and registration number stay private. |
| **Alumni** | Confirmed graduates by enrollment batch → program, with graduation year, plus a detailed list filtered by job or city. |
| **Alumni card** | Confirmed alumni create a card with their picture, program, batch and graduation from their verified record, and download it as a PNG. |
| **Search** | Instant suggestions in the top bar and a full search page (name, batch, program, faculty, enrollment year, graduation year, status). Results respect the privacy rules. |
| **Academic structure** | Batches, faculties and programs are separate records managed by admins, including which programs each batch offers. Batches 2022–2025 and 17 programs come seeded. |
| **Graduation** | Year and expected graduation are calculated from enrollment, program duration (4 years, Architecture 5) and a configurable policy. A daily database job marks who is eligible; an admin confirms, holds or corrects. |
| **Alumni chat** | Alumni only. Request (one per day) → accept/reject → private 1:1 chat with real-time delivery, typing, online status, unread counts, "Seen", block, and report message or conversation. |
| **Access** | Students: every verified profile, without contact details. Alumni: also other alumni's contact details, chat and the alumni card. Admins: records, but only the reported part of private chats. Enforced in the database. |
| **Notifications** | Real-time toasts and a page for verification, new academic year, graduation, messages, requests and report updates. |
| **Admin panel** | Statistics by batch, faculty and program; verify, add, edit, suspend and delete students; batches; faculties and programs; graduation; reports; roles and a full audit log. |

## Pages

`/` landing · `/login` · `/register` · `/verify-otp` · `/forgot-password` · `/reset-password` · `/onboarding` · `/pending` · `/dashboard` · `/family` · `/family/[id]` · `/alumni` · `/alumni/[id]` · `/alumni-card` · `/search` · `/batches` · `/batches/[slug]` · `/messages` · `/messages/[id]` · `/requests` · `/notifications` · `/profile` · `/profile/edit` · `/settings`

Admin: `/admin` · `/admin/users` · `/admin/users/new` · `/admin/users/[id]` · `/admin/graduation` · `/admin/batches` · `/admin/batches/[id]` · `/admin/departments` · `/admin/reports` · `/admin/audit`

## Project structure

```
app/
  (auth)/            login, register, verify-otp, forgot/reset password
  (app)/             authenticated shell (sidebar + top nav) and all member pages
  (admin)/admin/     admin panel, with its own layout (guarded in layout + RLS + RPC checks)
  actions/           server actions (auth, profile, connections, admin, students, …)
  auth/              /auth/confirm (email links), /auth/signout
  onboarding/        profile setup
components/          UI (shadcn/ui in components/ui), chat, shell, admin
lib/                 supabase clients, auth context, validation (zod), rate limiting
proxy.ts             session refresh + route protection (Next 16 "proxy", formerly middleware)
supabase/
  migrations/        SQL schema, RLS policies, functions, storage, seed data (run in file-name order)
  templates/         email templates (OTP code + password reset)
  config.jsonc       local Supabase config
```

---

## 1. Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. **Run the schema:** open *SQL Editor* and run **every file in `supabase/migrations/`, one after another, in file-name order**. This creates the tables, RLS policies, functions, triggers, the `avatars` storage bucket, Realtime policies, the daily graduation job (`pg_cron`) and the seed batches, faculties and programs.
   *Upgrading an existing database:* run the files that are newer than your last update, in order (`20261228000000_student_platform.sql` and later can be run again safely), then deploy the matching code straight away.
   *(Or with the CLI: `npx supabase link --project-ref <ref>`, then `npx supabase db push`.)*
3. **Auth → Providers → Email:**
   - Enable the Email provider and turn on **Confirm email**.
   - Set **Email OTP Expiration** to `600` seconds and **Email OTP Length** to `6`.
   - Under password requirements, set the minimum length to `8` and require lowercase, uppercase and digits.
4. **Auth → Email Templates.** The app verifies a 6-digit code, so the templates should include `{{ .Token }}`. (If you skip this step, Supabase's default email contains a link instead; clicking it in the same browser also works.)
   - **Confirm signup** and **Magic Link**: paste `supabase/templates/otp.html` (subject: *Your Aror Alumni verification code*).
   - **Reset Password**: paste `supabase/templates/recovery.html`.
5. **Auth → URL Configuration:** set **Site URL** to your production URL (for example `https://aror-alumni.vercel.app`). Add `http://localhost:3000/**` and `https://<your-domain>/**` to the redirect URLs. Password-reset and verification links only work for URLs on this list.
6. **Auth → SMTP (strongly recommended for production):** Supabase's built-in mailer sends only a few emails per hour. Add your own SMTP provider (Resend, SendGrid, Brevo, Gmail Workspace, …).
7. **Create the first admin.** Register normally through the app, then run this in the SQL editor:
   ```sql
   insert into public.admin_roles (user_id, role)
   select id, 'super_admin' from public.profiles where email = 'you@aror.edu.pk';
   update public.profiles set status = 'approved' where email = 'you@aror.edu.pk';
   ```
   From then on, admins approve everyone else in `/admin`. To turn approval off (new accounts auto-approved), use the toggle on the admin overview.

## 2. Environment variables

Only **two** variables are required. Copy `.env.example` to `.env.local`:

| Variable | Where to find it | Required? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → **Connect** button, or Project Settings → Data API → Project URL | **yes** |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API Keys → **Publishable** key (or legacy `anon` key) | **yes** |
| `NEXT_PUBLIC_SITE_URL` | your public site URL | optional (auto-detected) |
| `NEXT_PUBLIC_OTP_LENGTH` | only if you changed Supabase's *Email OTP Length* | optional (default `6`) |

- Both values are public by design. All data is protected by Row Level Security and `SECURITY DEFINER` functions in Postgres, so **no service_role / secret key is needed**. Never put a secret key in a `NEXT_PUBLIC_` variable.
- The names used by the Vercel Supabase integration also work: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Paste the bare value only: `https://abcd1234.supabase.co`, with no quotes, brackets or trailing dot. Stray spaces, quotes and trailing slashes are trimmed automatically.

## 3. Run locally

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000.

**Optional: fully local Supabase** (needs Docker):

```bash
npx supabase@latest start
```

This applies the migrations and prints a local URL and keys for `.env.local`. Emails (OTP codes, reset links) appear in Mailpit at http://127.0.0.1:54324.

Other scripts: `npm run build`, `npm run lint`, `npm run typecheck`.

## 4. Push to GitHub

```bash
git add .
```

```bash
git commit -m "Aror Alumni platform"
```

```bash
git push origin main
```

`.env.local` is git-ignored. Never commit keys.

## 5. Deploy to Vercel

1. In [vercel.com/new](https://vercel.com/new), import the GitHub repository. Next.js is detected automatically (`vercel.json` pins it).
2. Add the two variables using **either** option:
   - **Option A, easiest:** Vercel project → **Integrations** → *Browse Marketplace* → **Supabase** → connect your Supabase project. It adds the variables to every environment.
   - **Option B, manual:** Vercel project → **Settings → Environment Variables** (the project-wide page, *not* the "Development" environment page). Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, tick **Production, Preview and Development**, then **Save**.
   - **Option C, no environment variables at all:** on GitHub, open `supabase.public.ts`, click ✏️ **Edit**, put the Project URL in `url` and the **publishable / anon** key in `anonKey`, then **Commit changes**. Vercel redeploys automatically, so you can skip step 3. Both values are public by design (every visitor's browser receives them), so committing them is safe. **Never** put the secret / service_role key there.
3. **Redeploy:** Deployments → ⋯ on the latest deployment → **Redeploy**. `NEXT_PUBLIC_` values are built into the app, so a redeploy is required after adding or changing them.
4. In Supabase **Auth → URL Configuration**, set the Site URL to your Vercel domain and add `https://<your-domain>/**` to the redirect URLs.
5. Open `https://<your-domain>/api/health`. Every check should be ✓ (*Admin account* turns ✓ after step 7 of the Supabase setup).

### Troubleshooting a Vercel deployment

After deploying, open **`https://<your-site>/api/health`**. It checks every piece and says exactly what to fix (it never shows secret values):

| What you see | Cause | Fix |
|---|---|---|
| Every page shows **"Deployment setup"** | Environment variables missing | Add the 2 variables in Vercel → Settings → Environment Variables, then **Redeploy** |
| Still "Deployment setup" after adding them | Not redeployed, or saved only for *Development* | Make sure **Production** is ticked on each variable, then Deployments → ⋯ → **Redeploy** |
| Health: *"Database schema: Not installed"* or *"Update needed"* | SQL not run | Run the files in `supabase/migrations/` in the Supabase SQL editor |
| Health: *"Daily graduation job: Not scheduled"* | `pg_cron` is off | Supabase → Database → Extensions → enable `pg_cron`, then run `…_student_platform.sql` again |
| Health: *"anon / publishable key was rejected"* | Key from another project, or mistyped | Copy the URL and key from the **same** project |
| Health: *"…is a SECRET key"* | Secret key pasted in the public slot | Use the **publishable / anon** key |
| Build log: *"No Output Directory named 'public'"* | Framework preset set to "Other" | Fixed by the included `vercel.json`; or set Framework Preset to **Next.js** |
| Registration emails never arrive | Built-in mailer limit (~2–4/hour) | Add custom SMTP in Supabase → Auth → SMTP |
| Email links point to `localhost` | Supabase Site URL still `localhost` | Supabase → Auth → URL Configuration → set Site URL to your Vercel URL |
| "Verification link is invalid or has expired" | Link opened in another browser, or too old | Open it in the browser you registered in, or type the code instead |

---

## Graduation

- **Expected graduation** = enrollment year + program duration, in the month set by the graduation policy. The default policy is June; Batch 2022 has its own December policy. New batches need no code change.

  | Batch | 4-year programs | Architecture (5 years) |
  |---|---|---|
  | 2022 | December 2026 | December 2027 |
  | 2023 | June 2027 | June 2028 |
  | 2024 | June 2028 | June 2029 |
  | 2025 | June 2029 | June 2030 |

- **Daily job:** `pg_cron` runs `aror-graduation-job` at 19:05 UTC (00:05 in Pakistan). It updates each student's year and marks students who reached the date as *Eligible for graduation*. It needs no server or secret key.
- **Confirmation:** an eligible student stays in Family until an admin confirms the graduation in `/admin/graduation`. A policy can also confirm automatically. Students on hold are never confirmed automatically.
- **Exceptions:** admins can set a different year or graduation date, confirm early with the real date, put a graduation on hold, or undo it. Batch and program never change when a student graduates, and every step is in the audit log.
- A paused Supabase project (free plan, after inactivity) does not run the job. It catches up on the next run.

## Security model (summary)

- **Admin-only logins** on another domain need a row in `email_exceptions` (added in the SQL editor) and an admin role; other outside addresses are refused.
- **Domain lock:** the `enforce_university_email` trigger rejects any `auth.users` row whose email does not end in `@aror.edu.pk`, even for direct API calls with the anon key.
- **Profiles:** the raw `profiles` table is readable only by its owner and admins. Verified members read others through `family_directory` (cards) and `alumni_directory` (full profiles). Registration numbers and students' contact details go only to the owner and admins; alumni also see other alumni's contact details. Users can update only whitelisted columns, and triggers block changes to status, role, verified batch, program and graduation fields.
- **Chat:** alumni only. Messages can be read only by the two participants and sent only while the connection is accepted, both are alumni and neither has blocked the other. Realtime channels are private. Admins see only the messages attached to a report.
- **Admin actions** go through `SECURITY DEFINER` RPCs or RLS policies that check `is_admin()` / super admin in the database. Users cannot create notifications or grant themselves roles. Admin changes, record views and automatic transitions are written to `audit_logs`, which nobody can edit through the app.
- **Rate limits** are stored in `auth_rate_limits`, which no client can read or write directly. Access goes only through `SECURITY DEFINER` functions that whitelist actions, and a counter can be cleared only by the signed-in owner of that email. This is on top of Supabase Auth's own limits.
- **Times** (chat timestamps, "Today/Yesterday") are rendered in each viewer's own time zone after hydration, because the Vercel server runs in UTC.
- **Known trade-off:** the avatars bucket is public with random filenames.

## Tested flows

Tested end to end with Playwright against a local Supabase stack:

- Domain rejection on the client and the server (Gmail, Yahoo, other universities, lookalike domains).
- Registration with the OTP code **and** by clicking the email link, the duplicate-registration block, and onboarding.
- Login rate limiting, and abuse of the public database functions (blocked).
- Running with only the two public variables (no service key), with the integration's alternate variable names, and with variables missing (setup page + health report).
- No hydration errors with browsers in Pakistan and other non-UTC time zones.
- Pending-user lockout, admin approval and the approval notification.
- Family and Alumni placement, search, filters and privacy, including direct URLs.
- Graduation dates for every batch, December and June transitions, confirm, hold, undo and early graduation.
- Adding batches, programs and students, editing records, deleting an account and the audit log.
- Block, report with evidence, and reviewing a report as admin.
- Upgrading a database with older accounts, and a fresh install.
- Chat request → accept → real-time messaging with "Seen" receipts.
- Avatar upload, profile edit, logout and route protection.
- Password reset via email link, and suspension lockout.

A REST-level RLS test confirmed that each of the following is blocked:

- Reading another user's raw profile.
- Editing another user's profile, or changing your own status.
- Granting yourself admin, or calling admin RPCs as a non-admin.
- Forging notifications or creating batches.
- Reading the rate-limit table.
- Reading or injecting messages in someone else's chat.
- Anonymous access to the directory.
