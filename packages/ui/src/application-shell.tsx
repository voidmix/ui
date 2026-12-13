"use client";
import { isChineseLocale } from "./internal/locale";
import { useState, type ReactNode } from "react";
import { SettingsNavigation, type SettingsItem } from "./settings";
import { CommandMenuDialog } from "./components/command-menu";
import { Dialog } from "./components/dialog";
import { Button } from "./components/button";
import { useVoidmix } from "./ui/voidmix-provider";
import { cn } from "./lib/utils";

export type ApplicationShellProps = {
  brand: ReactNode;
  items: SettingsItem[];
  value: string;
  onNavigate: (id: string) => void;
  children: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  className?: string;
  density?: "compact" | "comfortable";
  searchLabel?: string;
  navigationLabel?: string;
};
export function ApplicationShell({
  brand,
  items,
  value,
  onNavigate,
  children,
  actions,
  footer,
  className,
  density = "comfortable",
  searchLabel,
  navigationLabel,
}: ApplicationShellProps) {
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const { locale, dir } = useVoidmix();
  const zh = isChineseLocale(locale);
  const label = navigationLabel ?? (zh ? "导航" : "Navigation");
  const find = searchLabel ?? (zh ? "搜索页面" : "Find a page");
  const page = items.find((item) => item.id === value);
  function go(id: string) {
    setMenu(false);
    if (id !== value) onNavigate(id);
  }
  const nav = <SettingsNavigation items={items} value={value} onChange={go} label={label} />;
  return (
    <div
      data-slot="application-shell"
      data-density={density}
      dir={dir}
      className={cn(
        "grid min-h-dvh min-w-0 bg-background text-foreground md:grid-cols-[15rem_minmax(0,1fr)]",
        density === "compact" && "[--spacing-control-md:2rem] [&_[data-slot=settings-row]]:py-1.5",
        className,
      )}
    >
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-auto border-e border-sidebar-border bg-sidebar px-3 text-sidebar-foreground md:flex">
        <div className="flex min-h-16 items-center gap-2 px-3 font-semibold">{brand}</div>
        <Button
          variant="outline"
          className="my-2 w-full justify-between bg-card px-3 text-muted-foreground [&_[data-slot=button-label]]:grow"
          onClick={() => setSearch(true)}
        >
          <span className="flex w-full items-center justify-between gap-3">
            {find}
            <kbd className="text-xs">⌘ K</kbd>
          </span>
        </Button>
        {nav}
        <div className="mt-auto p-3">{footer}</div>
      </aside>
      <div className="min-w-0">
        <header className="flex min-h-14 flex-wrap items-center gap-3 border-b border-border px-4 py-2 text-sm md:px-8">
          <Button variant="outline" className="md:hidden" onClick={() => setMenu(true)}>
            {label}
          </Button>
          <div className="hidden items-center gap-2 md:flex">
            {page?.group && <span className="text-muted-foreground">{page.group} /</span>}
            {page?.label}
          </div>
          <div className="ms-auto flex flex-wrap items-center gap-2">{actions}</div>
        </header>
        <main key={value} className="min-w-0 px-4 py-7 md:px-8 md:py-10">
          {children}
        </main>
      </div>
      <Dialog open={menu} onOpenChange={setMenu} title={brand} closeLabel={zh ? "关闭" : "Close"}>
        <Button
          variant="outline"
          onClick={() => {
            setMenu(false);
            setSearch(true);
          }}
        >
          {find}
        </Button>
        {nav}
        {footer}
      </Dialog>
      <CommandMenuDialog
        open={search}
        onOpenChange={setSearch}
        globalShortcut={!menu}
        askAssistant={false}
        label={find}
        placeholder={find}
        groups={[
          {
            id: "navigation",
            label,
            commands: items.map(({ id, label, icon, group }) => ({
              id,
              label,
              icon,
              keywords: group,
            })),
          },
        ]}
        onRun={go}
      />
    </div>
  );
}
