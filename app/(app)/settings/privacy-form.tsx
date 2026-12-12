"use client";

import { useState, useTransition } from "react";
import { Briefcase, Eye, ImageIcon, Loader2, Phone, Save, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { LinkedinIcon } from "@/components/linkedin-icon";
import { savePrivacyAction } from "@/app/actions/profile";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { Privacy, ProfileVisibility } from "@/lib/types";
import { cn } from "@/lib/utils";

const TOGGLES = [
  { key: "show_avatar", icon: ImageIcon, color: "#8B5CF6", title: "Show profile picture", text: "Let other alumni see your photo." },
  { key: "show_workplace", icon: Briefcase, color: "#0D9488", title: "Show current workplace", text: "Display your company name on your profile." },
  { key: "show_linkedin", icon: LinkedinIcon, color: "#3B82F6", title: "Show LinkedIn profile", text: "Show a link to your LinkedIn." },
  { key: "show_contact", icon: Phone, color: "#22C55E", title: "Show contact information", text: "Show your university email, contact email and phone." },
] as const;

const VISIBILITY: { value: ProfileVisibility; title: string; text: string }[] = [
  { value: "everyone", title: "All verified alumni", text: "Anyone approved in the community can find you." },
  { value: "batch", title: "My batch only", text: "Only alumni from your batch see you in the directory." },
  { value: "connections", title: "Connections only", text: "Hidden from the directory; only accepted connections can view." },
];

export function PrivacyForm({ initial }: { initial: Privacy }) {
  const [values, setValues] = useState(initial);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  return (
    <section className="rounded-2xl border border-border/70 bg-card p-6 shadow-soft">
      <div className="mb-5 flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-xl bg-brand-teal/12 text-brand-teal">
          <ShieldCheck className="size-5" />
        </span>
        <div>
          <h2 className="text-lg font-bold">Privacy settings</h2>
          <p className="text-sm text-muted-foreground">These are enforced by the database, not just hidden in the UI.</p>
        </div>
      </div>

      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
        <Eye className="size-4 text-brand-orange" /> Profile visibility
      </h3>
      <div className="grid gap-3 sm:grid-cols-3">
        {VISIBILITY.map((v) => (
          <button
            key={v.value}
            type="button"
            onClick={() => setValues((s) => ({ ...s, profile_visibility: v.value }))}
            className={cn(
              "rounded-xl border p-4 text-left transition-all cursor-pointer",
              values.profile_visibility === v.value ? "border-primary bg-primary/[0.04] ring-2 ring-primary/15" : "hover:border-primary/30",
            )}
          >
            <Users className={cn("mb-2 size-5", values.profile_visibility === v.value ? "text-primary" : "text-muted-foreground")} />
            <p className="text-sm font-semibold">{v.title}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{v.text}</p>
          </button>
        ))}
      </div>

      <div className="mt-6 divide-y divide-border/60 rounded-xl border border-border/60">
        {TOGGLES.map((t) => (
          <label key={t.key} className="flex cursor-pointer items-center gap-4 p-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ backgroundColor: `${t.color}1c`, color: t.color }}>
              <t.icon className="size-4.5" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold">{t.title}</span>
              <span className="block text-xs text-muted-foreground">{t.text}</span>
            </span>
            <Switch checked={values[t.key]} onCheckedChange={(c) => setValues((s) => ({ ...s, [t.key]: c }))} />
          </label>
        ))}
      </div>

      <div className="mt-5 flex justify-end">
        <Button
          disabled={!dirty || pending}
          onClick={() =>
            start(async () => {
              const res = await savePrivacyAction({
                show_avatar: values.show_avatar,
                show_contact: values.show_contact,
                show_workplace: values.show_workplace,
                show_linkedin: values.show_linkedin,
                profile_visibility: values.profile_visibility,
              });
              if (res.ok) toast.success(res.message);
              else toast.error(res.error);
            })
          }
        >
          {pending ? <Loader2 className="animate-spin" /> : <Save />} Save privacy settings
        </Button>
      </div>
    </section>
  );
}
