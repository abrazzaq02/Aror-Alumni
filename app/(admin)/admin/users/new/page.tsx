import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, UserPlus, X } from "lucide-react";
import { addStudent, cancelInvite } from "@/app/actions/students";
import { ActionButton, ActionForm, FormButton, FormField } from "@/components/action-form";
import { StudentFields } from "@/components/admin/student-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireAdmin } from "@/lib/auth";
import { loadPrograms } from "@/lib/programs";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Add student" };

interface Invite {
  email: string;
  full_name: string;
  registration_number: string;
  created_at: string;
  batches: { name: string } | null;
  departments: { name: string } | null;
}

export default async function AddStudentPage() {
  const { supabase } = await requireAdmin();
  const [{ data: batches }, programs, invites] = await Promise.all([
    supabase.from("batches").select("id,name").eq("is_active", true).order("year", { ascending: false }),
    loadPrograms(supabase),
    supabase
      .from("student_invites")
      .select("email,full_name,registration_number,created_at,batches(name),departments(name)")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  const waiting = (invites.data ?? []) as unknown as Invite[];

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm">
        <Link href="/admin/users">
          <ArrowLeft /> All registered
        </Link>
      </Button>
      <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <UserPlus className="size-5 text-primary" /> Add a student
        </h2>
        <p className="mb-5 mt-1 text-sm text-muted-foreground">
          The student is already verified by you. They register with this email, choose a password, and appear in Community and Networking. No email is sent, so please tell them.
        </p>
        <ActionForm action={addStudent} resetOnSuccess className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="email" label="University email" required>
              <Input id="email" name="email" type="email" required placeholder="f25ari01@aror.edu.pk" />
            </FormField>
            <StudentFields batches={batches ?? []} programs={programs} />
          </div>
          <FormButton>Add student</FormButton>
        </ActionForm>
      </section>
      <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
        <h2 className="mb-2 font-bold">Added, not registered yet ({waiting.length})</h2>
        {waiting.length ? (
          <ul className="divide-y divide-border/60">
            {waiting.map((i) => (
              <li key={i.email} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{i.full_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[i.email, i.registration_number, i.batches?.name, i.departments?.name, timeAgo(i.created_at)].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <ActionButton size="sm" variant="outline" action={cancelInvite.bind(null, i.email)} confirmText={`Remove ${i.full_name}?`}>
                  <X /> Remove
                </ActionButton>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Everyone you added has registered.</p>
        )}
      </section>
    </div>
  );
}
