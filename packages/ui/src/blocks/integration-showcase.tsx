import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { useId, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type ShowcaseIntegration = {
  id: string;
  name: string;
  description: string;
  logo?: ReactNode;
  href?: string;
};

export type ShowcaseIntegrationGroup = {
  id: string;
  label: string;
  integrations: readonly ShowcaseIntegration[];
};

export type IntegrationShowcaseProps = {
  title: string;
  description?: string;
  groups: readonly ShowcaseIntegrationGroup[];
  browse?: { label: string; href: string };
  className?: string;
};

const integrationClass = "flex min-w-0 items-center gap-3 rounded-control px-2 py-2.5";

export function IntegrationShowcase({
  title,
  description,
  groups,
  browse,
  className,
}: IntegrationShowcaseProps) {
  const titleId = useId();
  const populated = groups.filter((group) => group.integrations.length > 0);

  return (
    <section
      data-slot="integration-showcase"
      aria-labelledby={titleId}
      className={cn(
        "@container w-full min-w-0 overflow-hidden rounded-panel border border-border bg-card text-card-foreground",
        className,
      )}
    >
      <div className="grid @3xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.3fr)]">
        <header className="flex flex-col items-start justify-between gap-6 bg-info-soft/55 px-5 py-7 @lg:px-8 @3xl:py-10">
          <div>
            <h2
              id={titleId}
              className="max-w-[15ch] text-2xl leading-[1.1] font-semibold tracking-tight text-balance @lg:text-3xl"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-3 max-w-[44ch] text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          {browse && (
            <a
              href={browse.href}
              className={cn(
                "inline-flex min-h-9 items-center gap-2 rounded-control border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors motion-reduce:transition-none hover:bg-muted",
                focus,
              )}
            >
              {browse.label}
              <HugeiconsIcon icon={ArrowRight01Icon} size={15} aria-hidden="true" />
            </a>
          )}
        </header>
        {populated.length === 0 ? (
          <p className="px-5 py-8 text-sm text-muted-foreground">No integrations are listed yet.</p>
        ) : (
          <div className="divide-y divide-border border-t border-border px-4 @lg:px-6 @3xl:border-s @3xl:border-t-0">
            {populated.map((group) => (
              <section
                key={group.id}
                className="grid min-w-0 gap-1 py-4 @lg:grid-cols-[7.5rem_minmax(0,1fr)] @lg:gap-3"
              >
                <h3 className="px-2 py-1 text-sm font-medium text-foreground @lg:py-3">
                  {group.label}
                </h3>
                <ul className="grid min-w-0 list-none gap-1 p-0 @xl:grid-cols-2 @3xl:grid-cols-1 @5xl:grid-cols-2">
                  {group.integrations.map((integration) => {
                    const content = (
                      <>
                        <span
                          aria-hidden="true"
                          className="grid size-9 shrink-0 place-items-center rounded-control border border-border bg-background text-sm font-medium text-foreground [&>svg]:size-4.5"
                        >
                          {integration.logo ?? integration.name.slice(0, 1)}
                        </span>
                        <span className="grid min-w-0 gap-0.5">
                          <span className="text-sm font-medium wrap-anywhere">
                            {integration.name}
                          </span>
                          <span className="text-xs leading-snug text-muted-foreground wrap-anywhere">
                            {integration.description}
                          </span>
                        </span>
                      </>
                    );

                    return (
                      <li key={integration.id} className="min-w-0">
                        {integration.href ? (
                          <a
                            href={integration.href}
                            className={cn(
                              integrationClass,
                              "transition-colors motion-reduce:transition-none hover:bg-muted",
                              focus,
                            )}
                          >
                            {content}
                            <HugeiconsIcon
                              icon={ArrowRight01Icon}
                              size={14}
                              aria-hidden="true"
                              className="ms-auto shrink-0 text-muted-foreground"
                            />
                          </a>
                        ) : (
                          <div className={integrationClass}>{content}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
