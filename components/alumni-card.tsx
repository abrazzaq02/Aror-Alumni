import Link from "next/link";
import { Briefcase, Building2, Eye, GraduationCap, MapPin } from "lucide-react";
import { AcademicBadges } from "@/components/academic-badges";
import { ConnectionButton } from "@/components/connection-button";
import { OnlineAvatar } from "@/components/online-avatar";
import { Button } from "@/components/ui/button";
import type { ConnectionInfo, DirectoryProfile } from "@/lib/types";

export function AlumniCard({
  alum,
  currentUserId,
  canConnect,
  connection,
}: {
  alum: DirectoryProfile;
  currentUserId: string;
  canConnect: boolean;
  connection: ConnectionInfo | null;
}) {
  const color = alum.batch_color ?? "#F59E0B";
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="h-16" style={{ background: `linear-gradient(120deg, ${color}33, ${color}10)` }} />
      <div className="-mt-9 flex flex-1 flex-col px-5 pb-5">
        <Link href={`/alumni/${alum.id}`} className="w-fit">
          <OnlineAvatar userId={alum.id} name={alum.full_name} src={alum.avatar_url} className="size-18 text-xl ring-4" />
        </Link>
        <Link href={`/alumni/${alum.id}`} className="mt-3 font-bold leading-tight hover:text-primary">
          {alum.full_name}
        </Link>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {alum.batch_name && (
            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold" style={{ backgroundColor: `${color}1c`, color }}>
              <GraduationCap className="size-3" /> {alum.batch_name}
            </span>
          )}
          <AcademicBadges status={alum.academic_status} year={alum.academic_year} />
        </div>
        <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
          {alum.department && (
            <li className="flex items-center gap-2">
              <Building2 className="size-3.5 shrink-0 text-brand-purple" /> <span className="truncate">{alum.department}</span>
            </li>
          )}
          {alum.current_job && (
            <li className="flex items-center gap-2">
              <Briefcase className="size-3.5 shrink-0 text-brand-teal" />
              <span className="truncate">
                {alum.current_job}
                {alum.company ? ` · ${alum.company}` : ""}
              </span>
            </li>
          )}
          {alum.city && (
            <li className="flex items-center gap-2">
              <MapPin className="size-3.5 shrink-0 text-brand-orange" /> <span className="truncate">{alum.city}</span>
            </li>
          )}
        </ul>
        <div className="mt-auto flex flex-col gap-2 pt-4">
          <Button asChild variant="outline" size="sm">
            <Link href={`/alumni/${alum.id}`}>
              <Eye /> View Profile
            </Link>
          </Button>
          {canConnect && alum.id !== currentUserId && (
            <ConnectionButton
              size="sm"
              otherId={alum.id}
              otherName={alum.full_name}
              currentUserId={currentUserId}
              connection={connection}
            />
          )}
        </div>
      </div>
    </div>
  );
}
