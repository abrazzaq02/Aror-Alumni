import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { CheckCircle2, CircleAlert, ExternalLink, Wrench } from "lucide-react";
import { REQUIRED_ENV, invalidEnv, isConfigured } from "@/lib/config";

export const metadata: Metadata = { title: "Setup required", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function SetupPage() {
  if (isConfigured()) redirect("/");
  const invalid = invalidEnv();
  const vercelEnv = process.env.VERCEL_ENV; // production | preview | development
  const envLabel = vercelEnv ? vercelEnv[0].toUpperCase() + vercelEnv.slice(1) : null;

  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-3xl border border-border/70 bg-card p-8 shadow-lift">
        <div className="flex items-center gap-3">
          <Image src="/aror-logo.jpg" alt="Aror University" width={48} height={48} className="rounded-full" />
          <div>
            <p className="font-display text-xl font-semibold text-primary">Aror Alumni</p>
            <p className="text-xs font-semibold uppercase tracking-widest text-gold">Deployment setup</p>
          </div>
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-2xl bg-brand-orange/10 p-4">
          <Wrench className="mt-0.5 size-5 shrink-0 text-brand-orange" />
          <p className="text-sm">
            The app is deployed, but it isn&apos;t connected to Supabase yet. Add the environment variables below, then{" "}
            <strong>redeploy</strong>.
          </p>
        </div>

        {envLabel && (
          <p className="mt-4 rounded-2xl border border-border/60 bg-muted/40 p-4 text-sm">
            This deployment is running in the <strong>{envLabel}</strong> environment. On Vercel, the variables must be
            ticked for <strong>{envLabel}</strong> — variables saved only for &ldquo;Development&rdquo; are not used by your
            live site.
          </p>
        )}

        <h2 className="mt-6 font-bold">Environment variables (only these two are required)</h2>
        <ul className="mt-3 divide-y divide-border/60 rounded-2xl border border-border/60">
          {REQUIRED_ENV.map((v) => {
            const ok = !!v.value?.trim();
            return (
              <li key={v.name} className="flex items-start gap-3 p-4">
                {ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand-green" /> : <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />}
                <div className="min-w-0">
                  <code className="break-all text-sm font-semibold">{v.name}</code>
                  <p className="text-xs text-muted-foreground">{ok ? "Set" : `Missing — find it in ${v.where}`}</p>
                </div>
              </li>
            );
          })}
        </ul>
        {invalid.length > 0 && (
          <ul className="mt-3 space-y-2">
            {invalid.map((p) => (
              <li key={p} className="flex gap-2 rounded-xl bg-destructive/8 p-3 text-sm text-destructive">
                <CircleAlert className="mt-0.5 size-4 shrink-0" /> {p}
              </li>
            ))}
          </ul>
        )}

        <h2 className="mt-6 font-bold">How to fix it on Vercel</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-foreground/85">
          <li>
            Open your project on Vercel → <strong>Settings → Environment Variables</strong> (the project-wide page, not
            the &ldquo;Development&rdquo; environment page).
          </li>
          <li>
            Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>. Paste only the value
            itself — for example <code>https://abcd1234.supabase.co</code> — with no brackets, quotes, spaces or trailing
            dot.
          </li>
          <li>
            Under <strong>Environments</strong> tick <strong>Production</strong>, <strong>Preview</strong> and{" "}
            <strong>Development</strong>, then <strong>Save</strong>.
          </li>
          <li>
            Go to <strong>Deployments</strong>, open the ⋯ menu on the latest deployment and choose <strong>Redeploy</strong>.
            Values starting with <code>NEXT_PUBLIC_</code> are built into the app, so adding them without redeploying has no effect.
          </li>
          <li>
            Open <code>/api/health</code> on your site to confirm Supabase, the database schema and storage are all ready.
          </li>
        </ol>
        <p className="mt-4 text-sm text-foreground/85">
          <strong>No access to environment variables?</strong> Open <code>supabase.public.ts</code> in your GitHub
          repository, click the ✏️ edit button, paste the Project URL and the <em>publishable / anon</em> key between the
          quotes, and commit. Vercel redeploys automatically.
        </p>
        <p className="mt-4 text-sm text-foreground/85">
          <strong>Shortcut:</strong> in Vercel go to <strong>Integrations → Supabase</strong> (Marketplace) and connect your
          Supabase project — it adds these variables to every environment automatically. Then redeploy.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          No secret / service_role key is needed. Never put a secret key in a <code>NEXT_PUBLIC_</code> variable.
        </p>
        <a
          href="https://vercel.com/docs/projects/environment-variables"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          Vercel docs: environment variables <ExternalLink className="size-3.5" />
        </a>
      </div>
    </div>
  );
}
