import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/utils";

export interface ChartCardProps extends Omit<ComponentProps<"section">, "title"> {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  footer?: ReactNode;
}

export function ChartCard({
  title,
  description,
  action,
  footer,
  children,
  className,
  ...props
}: ChartCardProps) {
  return (
    <section
      data-slot="chart-card"
      className={cn(
        "flex flex-col rounded-panel border border-border bg-card text-card-foreground shadow-card",
        className,
      )}
      {...props}
    >
      <header className="flex flex-wrap items-start justify-between gap-2 px-5 pt-5 pb-3">
        <div className="space-y-0.5">
          <h3 className="m-0 text-sm font-semibold tracking-tight text-card-foreground">{title}</h3>
          {description && <p className="m-0 text-xs text-muted-foreground">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      <div className="flex-1 px-4 pb-4">{children}</div>
      {footer && (
        <footer className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
          {footer}
        </footer>
      )}
    </section>
  );
}
