# Aror Alumni

**One University. Countless Connections.**

Full-stack alumni networking platform for Aror University of Art, Architecture, Design & Heritage, Sukkur. Only verified `@aror.edu.pk` email holders can register, and an optional admin approval step confirms alumni status.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui · Lucide · Supabase (Postgres, Auth, Storage, Realtime) · Vercel

---

## Features

| Area | What it does |
|---|---|
| **Auth** | Login (remember me, forgot password) and a 3-step registration: details → 6-digit email OTP → password. The `@aror.edu.pk` domain is validated in the browser, in server actions **and** by a database trigger on `auth.users`. |
| **Security** | Passwords are hashed by Supabase Auth. OTPs expire after 10 minutes. There are database-backed rate limits on OTP sends, OTP checks, logins and password resets, and duplicate registrations are blocked. RLS is on every table, column-level grants apply, and admin checks run in Postgres. |
| **Profiles** | Onboarding wizard, avatar upload (Supabase Storage), edit profile, public profile pages. |
| **Directory** | Search by name, batch, department, graduation year, profession and city, with pagination. |
| **Batches** | Spring 2022, Fall 2022, Fall 2023 and Fall 2024 come seeded. Admins can add more (Spring 2025, Fall 2025, …). |
| **Connections & chat** | Request (one per day) → accept/reject → private 1:1 chat. Real-time delivery, typing indicator, online presence, unread counts, "Seen/Delivered", message history. |
| **Community access** | Members must be approved by an admin and have reached their graduation year (admins are exempt). Members see each other's full profiles, including contact details. Enforced in the database by `is_approved()` and the `alumni_directory` view. |
| **Notifications** | Real-time toasts plus a notifications page for requests, acceptances and account approvals. |
| **Admin panel** | Platform stats; approve, reject, suspend or reactivate users; grant admin roles (super admin only); manage batches; handle reports; switch the approval requirement on or off. |

## Pages

`/` landing · `/login` · `/register` · `/verify-otp` · `/forgot-password` · `/reset-password` · `/onboarding` (profile setup) · `/dashboard` · `/profile` · `/profile/edit` · `/alumni` (directory) · `/alumni/[id]` · `/batches` · `/batches/[slug]` · `/messages` · `/messages/[id]` · `/requests` · `/notifications` · `/settings` (password) · `/pending` · `/admin` · `/admin/users` · `/admin/batches` · `/admin/reports`

## Project structure

```
app/
  (auth)/            login, register, verify-otp, forgot/reset password
  (app)/             authenticated shell (sidebar + top nav) and all member pages
  (admin)/admin/     admin panel, with its own layout (guarded in layout + RLS + RPC checks)
  actions/           server actions (auth, profile, connections, admin, …)
  auth/              /auth/confirm (email links), /auth/signout
  onboarding/        profile setup
components/          UI (shadcn/ui in components/ui), chat, shell, admin
lib/                 supabase clients, auth context, validation (zod), rate limiting
proxy.ts             session refresh + route protection (Next 16 "proxy", formerly middleware)
supabase/
  migrations/        complete SQL schema, RLS policies, functions, storage, seed batches
  templates/         email templates (OTP code + password reset)
  config.jsonc       local Supabase config
```

---

## 1. Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. **Run the schema:** open *SQL Editor*, paste the whole of `supabase/migrations/20261212000000_aror_alumni_schema.sql` and run it. This creates the tables, RLS policies, functions, triggers, the `avatars` storage bucket, Realtime publication and the seed batches.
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

This applies the migration and prints a local URL and keys for `.env.local`. Emails (OTP codes, reset links) appear in Mailpit at http://127.0.0.1:54324.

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
| Health: *"Database schema: Not installed"* | Schema SQL not run | Run `supabase/migrations/…_schema.sql` in the Supabase SQL editor |
| Health: *"anon / publishable key was rejected"* | Key from another project, or mistyped | Copy the URL and key from the **same** project |
| Health: *"…is a SECRET key"* | Secret key pasted in the public slot | Use the **publishable / anon** key |
| Build log: *"No Output Directory named 'public'"* | Framework preset set to "Other" | Fixed by the included `vercel.json`; or set Framework Preset to **Next.js** |
| Registration emails never arrive | Built-in mailer limit (~2–4/hour) | Add custom SMTP in Supabase → Auth → SMTP |
| Email links point to `localhost` | Supabase Site URL still `localhost` | Supabase → Auth → URL Configuration → set Site URL to your Vercel URL |
| "Verification link is invalid or has expired" | Link opened in another browser, or too old | Open it in the browser you registered in, or type the code instead |

---

## Security model (summary)

- **Admin-only logins** on another domain need a row in `email_exceptions` (added in the SQL editor) and an admin role; other outside addresses are refused.
- **Domain lock:** the `enforce_university_email` trigger rejects any `auth.users` row whose email does not end in `@aror.edu.pk`, even for direct API calls with the anon key.
- **Profiles:** the raw `profiles` table is readable only by its owner and admins. Everyone else reads through the `alumni_directory` view, which shows approved graduates only. Users can update only whitelisted columns, and a trigger prevents changes to `status`, `email` and similar fields.
- **Chat:** messages can be read only by conversation participants. Messages can be inserted only by a participant whose connection is still `accepted` and whose account is approved.
- **Connections, notifications, admin actions** go through `SECURITY DEFINER` RPCs that check `auth.uid()` and `is_admin()` server-side. Users cannot create notifications or grant themselves roles.
- **Rate limits** are stored in `auth_rate_limits`, which no client can read or write directly. Access goes only through `SECURITY DEFINER` functions that whitelist actions, and a counter can be cleared only by the signed-in owner of that email. This is on top of Supabase Auth's own limits.
- **Times** (chat timestamps, "Today/Yesterday") are rendered in each viewer's own time zone after hydration, because the Vercel server runs in UTC.
- **Known trade-offs:**
  - Online presence and typing indicators use public Realtime channels. They expose user IDs and "is typing" events, never message content.
  - The avatars bucket is public with random filenames.

## Tested flows

Tested end to end with Playwright against a local Supabase stack:

- Domain rejection on the client and the server (Gmail, Yahoo, other universities, lookalike domains).
- Registration with the OTP code **and** by clicking the email link, the duplicate-registration block, and onboarding.
- Login rate limiting, and abuse of the public database functions (blocked).
- Running with only the two public variables (no service key), with the integration's alternate variable names, and with variables missing (setup page + health report).
- No hydration errors with browsers in Pakistan and other non-UTC time zones.
- Pending-user lockout, admin approval and the approval notification.
- Directory search and filters, and batch pages.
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
