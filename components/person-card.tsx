import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AcademicBadges } from "@/components/academic-badges";
import { UserAvatar } from "@/components/user-avatar";
import type { PersonCardData } from "@/lib/types";

/** Compact card that opens the person's profile. */
export function PersonCard({ person, href, note }: { person: PersonCardData; href: string; note?: string }) {
  const body = (
    <>
      <UserAvatar name={person.full_name} src={person.avatar_url} seed={person.id} className="size-12" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold leading-tight">{person.full_name}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {[person.batch_name, person.department].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <AcademicBadges status={person.academic_status} year={person.academic_year} />
          {person.academic_status === "alumni" && person.graduation_year && (
            <span className="text-xs text-muted-foreground">Class of {person.graduation_year}</span>
          )}
        </div>
        {note && <p className="mt-1 truncate text-[11px] text-muted-foreground">{note}</p>}
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </>
  );
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-3.5 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-lift"
    >
      {body}
    </Link>
  );
}
