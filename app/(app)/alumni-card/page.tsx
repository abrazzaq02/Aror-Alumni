import type { Metadata } from "next";
import Link from "next/link";
import { Camera, IdCard } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { monthYear } from "@/lib/academic";
import { requireAlumni } from "@/lib/auth";
import type { DirectoryProfile } from "@/lib/types";
import { AlumniCard } from "./alumni-card";

export const metadata: Metadata = { title: "Alumni card" };

/** Confirmed alumni only. Everything on the card comes from the signed-in person's own record. */
export default async function AlumniCardPage() {
  const { supabase, user } = await requireAlumni();
  const { data, error } = await supabase.from("alumni_directory").select("*").eq("id", user.id).single<DirectoryProfile>();
  if (error) throw new Error("Could not load your card. Please try again.");

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader icon={IdCard} title="Alumni Card" description="Made from your verified record. Download it to keep or print." color="#A07C2C" />
      {data.avatar_url ? (
        <AlumniCard
          name={data.full_name}
          photo={data.avatar_url}
          rows={[
            { label: "Program", value: [data.degree, data.department].filter(Boolean).join(" ") },
            { label: "Batch", value: data.batch_name ?? "" },
            { label: "Graduated", value: monthYear(data.graduation_date) ?? String(data.graduation_year ?? "") },
            { label: "Registration no.", value: data.registration_number ?? "" },
          ].filter((r) => r.value)}
        />
      ) : (
        <div className="rounded-3xl border border-border/70 bg-card p-8 text-center shadow-soft">
          <Camera className="mx-auto size-10 text-gold" />
          <h2 className="mt-3 text-lg font-bold">Add your picture first</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">The card shows your profile picture. Add one, then come back here.</p>
          <Button asChild className="mt-5">
            <Link href="/profile/edit">Add picture</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
