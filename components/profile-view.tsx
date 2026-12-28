import Link from "next/link";
import {
  Briefcase,
  Building2,
  CalendarDays,
  Clock,
  GraduationCap,
  IdCard,
  Mail,
  MapPin,
  Phone,
  School,
  Sparkles,
  UserRound,
} from "lucide-react";
import { LinkedinIcon } from "@/components/linkedin-icon";
import { OnlineAvatar } from "@/components/online-avatar";
import { Badge } from "@/components/ui/badge";
import { academicLabel, monthYear } from "@/lib/academic";
import type { AcademicStatus } from "@/lib/types";

export interface ProfileViewData {
  id: string;
  full_name: string;
  avatar_url: string | null;
  batch_name: string | null;
  batch_slug: string | null;
  batch_color: string | null;
  degree: string | null;
  department: string | null;
  graduation_year: number | null;
  faculty: string | null;
  enrollment_year: number | null;
  duration_years: number | null;
  academic_status: AcademicStatus;
  academic_year: number | null;
  expected_graduation_date: string | null;
  graduation_date: string | null;
  registration_number: string | null;
  current_job: string | null;
  company: string | null;
  city: string | null;
  linkedin_url: string | null;
  bio: string | null;
  skills: string[];
  email: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  status?: string;
  last_seen_at?: string | null;
}

export function ProfileView({
  data,
  actions,
  badges,
  footer,
  hiddenContact,
}: {
  data: ProfileViewData;
  actions?: React.ReactNode;
  badges?: React.ReactNode;
  footer?: React.ReactNode;
  hiddenContact?: boolean;
}) {
  const color = data.batch_color ?? "#F59E0B";
  const hasContact = data.email || data.contact_email || data.contact_phone || data.linkedin_url;

  return (
    <div className="space-y-6 animate-fade-up">
      <section className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-soft">
        <div className="relative h-36 sm:h-44" style={{ background: `linear-gradient(120deg, ${color}55, ${color}18 60%, #F8F4EA)` }}>
          <div className="absolute inset-0 bg-dots opacity-50" />
          <GraduationCap className="absolute right-6 top-6 size-20 opacity-20" style={{ color }} />
        </div>
        <div className="px-6 pb-6 sm:px-8">
          <div className="-mt-14 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <OnlineAvatar userId={data.id} name={data.full_name} src={data.avatar_url} className="size-28 text-3xl ring-[5px]" />
            {actions && <div className="flex flex-wrap gap-2 sm:pb-1">{actions}</div>}
          </div>
          <div className="mt-4">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl font-semibold tracking-tight">{data.full_name}</h1>
              {badges}
            </div>
            {(data.current_job || data.company) && (
              <p className="mt-1 text-muted-foreground">
                {data.current_job}
                {data.current_job && data.company ? " at " : ""}
                {data.company && <span className="font-semibold text-foreground">{data.company}</span>}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {data.batch_name && (
                <Link
                  href={data.batch_slug ? `/batches/${data.batch_slug}` : "/alumni"}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-opacity hover:opacity-80"
                  style={{ backgroundColor: `${color}1f`, color }}
                >
                  <GraduationCap className="size-3.5" /> {data.batch_name}
                </Link>
              )}
              {data.city && (
                <Badge variant="warning">
                  <MapPin /> {data.city}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <InfoCard icon={UserRound} color="#8B5CF6" title="About">
            {data.bio ? (
              <p className="whitespace-pre-line leading-relaxed text-foreground/85">{data.bio}</p>
            ) : (
              <p className="text-sm text-muted-foreground">No bio added yet.</p>
            )}
          </InfoCard>

          <InfoCard icon={GraduationCap} color="#F59E0B" title="Education">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Item icon={GraduationCap} color="#F59E0B" label="Program" value={[data.degree, data.department].filter(Boolean).join(" ")} />
              <Item icon={Building2} color="#8B5CF6" label="Faculty" value={data.faculty} />
              <Item icon={Sparkles} color="#22C55E" label="Batch" value={data.batch_name} />
              <Item icon={CalendarDays} color="#0D9488" label="Enrolled" value={data.enrollment_year?.toString()} />
              <Item icon={Clock} color="#F97316" label="Degree duration" value={data.duration_years ? `${data.duration_years} years` : null} />
              {data.registration_number && <Item icon={IdCard} color="#64748B" label="Registration number (private)" value={data.registration_number} />}
            </dl>
          </InfoCard>

          <InfoCard icon={Sparkles} color="#0D9488" title="Skills">
            {data.skills?.length ? (
              <div className="flex flex-wrap gap-2">
                {data.skills.map((s, i) => (
                  <Badge key={s} variant={(["teal", "purple", "blue", "warning", "success"] as const)[i % 5]} className="px-3 py-1 text-sm">
                    {s}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No skills listed.</p>
            )}
          </InfoCard>
        </div>

        <div className="space-y-6">
          <InfoCard icon={School} color="#3B82F6" title="Current status">
            <p className="font-display text-2xl font-semibold">{academicLabel(data.academic_status, data.academic_year)}</p>
            {data.academic_status !== "alumni" && data.academic_year && data.duration_years && (
              <div className="mt-3 flex gap-1.5" role="img" aria-label={`Year ${data.academic_year} of ${data.duration_years}`}>
                {Array.from({ length: data.duration_years }, (_, i) => (
                  <span key={i} className={`h-2 flex-1 rounded-full ${i < data.academic_year! ? "bg-brand-blue" : "bg-muted"}`} />
                ))}
              </div>
            )}
            <p className="mt-3 text-sm text-muted-foreground">
              {data.academic_status === "alumni"
                ? `Graduated ${monthYear(data.graduation_date) ?? data.graduation_year ?? ""}`
                : `Expected graduation: ${monthYear(data.expected_graduation_date) ?? "not set"}`}
            </p>
          </InfoCard>
          <InfoCard icon={Briefcase} color="#0D9488" title="Work">
            <dl className="space-y-4">
              <Item icon={Briefcase} color="#0D9488" label="Current Job" value={data.current_job} />
              <Item icon={Building2} color="#3B82F6" label="Company" value={data.company} />
              <Item icon={MapPin} color="#F59E0B" label="City" value={data.city} />
            </dl>
          </InfoCard>
          <InfoCard icon={Mail} color="#22C55E" title="Contact">
            {hasContact ? (
              <ul className="space-y-3 text-sm">
                {data.linkedin_url && (
                  <li>
                    <a href={data.linkedin_url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-2.5 font-medium text-[#0A66C2] hover:underline">
                      <LinkedinIcon className="size-4" /> LinkedIn profile
                    </a>
                  </li>
                )}
                {data.email && (
                  <li className="flex items-center gap-2.5 break-all">
                    <Mail className="size-4 shrink-0 text-primary" /> {data.email}
                  </li>
                )}
                {data.contact_email && (
                  <li className="flex items-center gap-2.5 break-all">
                    <Mail className="size-4 shrink-0 text-brand-green" /> {data.contact_email}
                  </li>
                )}
                {data.contact_phone && (
                  <li className="flex items-center gap-2.5">
                    <Phone className="size-4 shrink-0 text-brand-teal" /> {data.contact_phone}
                  </li>
                )}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{hiddenContact ? "Private. Only the student and the admins can see it." : "No contact details to show."}</p>
            )}
          </InfoCard>
          {footer}
        </div>
      </div>
    </div>
  );
}

function InfoCard({
  icon: Icon,
  color,
  title,
  children,
}: {
  icon: typeof Mail;
  color: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border/70 bg-card p-6 shadow-soft">
      <h2 className="mb-4 flex items-center gap-2.5 font-bold">
        <span className="grid size-8 place-items-center rounded-lg" style={{ backgroundColor: `${color}1f`, color }}>
          <Icon className="size-4" />
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Item({
  icon: Icon,
  color,
  label,
  value,
}: {
  icon: typeof Mail;
  color: string;
  label: string;
  value?: string | null;
}) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0" style={{ color }} />
      <div>
        <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
        <dd className="text-sm font-semibold">{value || <span className="font-normal text-muted-foreground">—</span>}</dd>
      </div>
    </div>
  );
}
