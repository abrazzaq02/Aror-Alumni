import type { LucideIcon } from "lucide-react";

export function StatCard({
  icon: Icon,
  label,
  value,
  color,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  color: string;
  hint?: string;
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card p-5 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift">
      <div
        className="absolute -right-6 -top-6 size-24 rounded-full opacity-60 transition-transform duration-500 group-hover:scale-125"
        style={{ backgroundColor: `${color}14` }}
      />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <div className="grid size-11 place-items-center rounded-xl" style={{ backgroundColor: `${color}1f`, color }}>
          <Icon className="size-5.5" />
        </div>
      </div>
    </div>
  );
}
