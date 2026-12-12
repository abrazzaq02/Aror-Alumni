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

        <h2 className="mt-6 font-bold">Environment variables</h2>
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
          <li>Open your project on Vercel → <strong>Settings → Environment Variables</strong>.</li>
          <li>Add each missing variable for the <strong>Production</strong>, <strong>Preview</strong> and <strong>Development</strong> environments.</li>
          <li>
            Go to <strong>Deployments</strong>, open the ⋯ menu on the latest deployment and choose <strong>Redeploy</strong>.
            Values starting with <code>NEXT_PUBLIC_</code> are built into the app, so adding them without redeploying has no effect.
          </li>
          <li>
            Open <code>/api/health</code> on your site to confirm Supabase, the database schema and storage are all ready.
          </li>
        </ol>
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
