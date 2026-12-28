import { CalendarClock, GraduationCap, School, UserX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { yearLabel } from "@/lib/academic";
import type { AcademicStatus } from "@/lib/types";

export function AcademicBadges({
  status,
  year,
  className,
}: {
  status: AcademicStatus;
  year: number | null | undefined;
  className?: string;
}) {
  if (status === "alumni")
    return (
      <Badge variant="success" className={className}>
        <GraduationCap /> Alumni
      </Badge>
    );
  if (status === "inactive")
    return (
      <Badge variant="secondary" className={className}>
        <UserX /> Not enrolled
      </Badge>
    );
  return (
    <>
      <Badge variant="blue" className={className}>
        <School /> {year ? yearLabel(year) : "Active Student"}
      </Badge>
      {status === "graduation_eligible" && (
        <Badge variant="warning" className={className}>
          <CalendarClock /> Eligible for graduation
        </Badge>
      )}
    </>
  );
}
