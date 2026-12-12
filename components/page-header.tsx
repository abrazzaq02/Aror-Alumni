import type { LucideIcon } from "lucide-react";

export function PageHeader({
  icon: Icon,
  title,
  description,
  color = "#7A1F2B",
  actions,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  color?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-fade-up">
      <div className="flex items-center gap-3.5">
        {Icon && (
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl" style={{ backgroundColor: `${color}1a`, color }}>
            <Icon className="size-6" />
          </div>
        )}
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
