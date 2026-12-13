"use client";
import { isChineseLocale } from "./internal/locale";

import { useEffect, useId, type ReactNode } from "react";
import { Button } from "./components/button";
import { cn } from "./lib/utils";
import { focus } from "./ui/control-styles";
import { useVoidmix } from "./ui/voidmix-provider";

type SectionProps = {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};
export type SettingsItem = {
  id: string;
  label: string;
  icon?: ReactNode;
  group?: string;
  badge?: ReactNode;
};

export function SettingsLayout({
  navigation,
  children,
  className,
}: {
  navigation?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-slot="settings-layout"
      className={cn(
        "grid min-w-0 items-start gap-6",
        navigation && "md:grid-cols-[13rem_minmax(0,1fr)]",
        className,
      )}
    >
      {navigation}
      {children}
    </div>
  );
}

export function SettingsNavigation({
  items,
  value,
  onChange,
  label,
}: {
  items: SettingsItem[];
  value: string;
  onChange: (id: string) => void;
  label?: string;
}) {
  const { locale } = useVoidmix();
  return (
    <nav
      aria-label={label ?? (isChineseLocale(locale) ? "设置" : "Settings")}
      data-slot="settings-navigation"
      className="grid min-w-0 gap-1"
    >
      {items.map((item, i) => (
        <div key={item.id}>
          {item.group && items[i - 1]?.group !== item.group && (
            <div className="px-3 pt-5 pb-1.5 text-xs font-medium text-muted-foreground">
              {item.group}
            </div>
          )}
          <button
            type="button"
            className={cn(
              "flex w-full cursor-pointer items-center gap-3 rounded-control px-3 py-2 text-start text-sm hover:bg-sidebar-accent aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:shadow-xs [&_svg]:size-4 aria-[current=page]:[&_svg]:text-accent-foreground",
              focus,
            )}
            aria-current={value === item.id ? "page" : undefined}
            onClick={() => onChange(item.id)}
          >
            {item.icon}
            <span className="min-w-0 grow wrap-anywhere">{item.label}</span>
            {item.badge}
          </button>
        </div>
      ))}
    </nav>
  );
}
export function SettingsPage({ title, description, actions, children, className }: SectionProps) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      data-slot="settings-page"
      className={cn("mx-auto w-full max-w-3xl min-w-0", className)}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-6">
        <div className="min-w-0">
          <h1 id={id} className="text-2xl font-semibold tracking-tight wrap-anywhere">
            {title}
          </h1>
          {description && <div className="mt-1 text-sm text-muted-foreground">{description}</div>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}
export function SettingsSection({
  title,
  description,
  actions,
  children,
  className,
}: SectionProps) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      data-slot="settings-section"
      className={cn("border-b border-border py-6", className)}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id={id} className="font-semibold">
            {title}
          </h2>
          {description && <div className="mt-1 text-sm text-muted-foreground">{description}</div>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
export function SettingsRow({
  label,
  htmlFor,
  description,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor?: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div
      data-slot="settings-row"
      role="group"
      aria-labelledby={id}
      className={cn(
        "grid min-w-0 items-center gap-2 py-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6",
        className,
      )}
    >
      <div className="text-sm font-medium wrap-anywhere">
        {htmlFor ? (
          <label htmlFor={htmlFor} id={id}>
            {label}
          </label>
        ) : (
          <span id={id}>{label}</span>
        )}
        {description && (
          <div className="mt-1 text-xs font-normal leading-5 text-muted-foreground">
            {description}
          </div>
        )}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
export function SettingsSaveBar({
  dirty,
  pending = false,
  saveLabel,
  discardLabel,
  status,
  form,
}: {
  dirty: boolean;
  pending?: boolean;
  saveLabel?: string;
  discardLabel?: string;
  status?: ReactNode;
  form?: string;
}) {
  const zh = isChineseLocale(useVoidmix().locale);
  return (
    <div
      data-slot="settings-save-bar"
      className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 bg-background py-4"
    >
      <span role="status" className="me-auto text-sm text-muted-foreground">
        {status ?? (dirty ? (zh ? "有未保存的修改" : "Unsaved changes") : null)}
      </span>
      <Button form={form} type="reset" variant="outline" disabled={!dirty || pending}>
        {discardLabel ?? (zh ? "撤销修改" : "Discard")}
      </Button>
      <Button form={form} type="submit" loading={pending} disabled={!dirty}>
        {saveLabel ?? (zh ? "保存修改" : "Save changes")}
      </Button>
    </div>
  );
}
export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);
}
