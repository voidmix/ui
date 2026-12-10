"use client";

import { useState } from "react";
import { MotionRoot } from "@voidmix/ui";
import { Button } from "@voidmix/ui/components/button";
import { SegmentedControl } from "@voidmix/ui/components/segmented-control";
import { cn } from "@voidmix/ui/lib/utils";
import { focus } from "@voidmix/ui/ui/control-styles";
import {
  AnimateIcon,
  Check,
  Copy01,
  Delete02,
  Download01,
  Key01,
  Moon02,
  Notification01,
  PanelLeftClose,
  PanelLeftOpen,
  Refresh,
  Search01,
  Send,
  Settings02,
  Shield01,
  Sparkles,
  Sun03,
  Terminal,
  Zap,
} from "@voidmix/ui/icons";

const ICONS = [
  { name: "Notification01", slug: "notification-01", Icon: Notification01 },
  { name: "Check", slug: "check", Icon: Check },
  { name: "Copy01", slug: "copy-01", Icon: Copy01 },
  { name: "Download01", slug: "download-01", Icon: Download01 },
  { name: "Send", slug: "send", Icon: Send },
  { name: "Terminal", slug: "terminal", Icon: Terminal },
  { name: "Shield01", slug: "shield-01", Icon: Shield01 },
  { name: "Key01", slug: "key-01", Icon: Key01 },
  { name: "Zap", slug: "zap", Icon: Zap },
  { name: "Refresh", slug: "refresh", Icon: Refresh },
  { name: "Sparkles", slug: "sparkles", Icon: Sparkles },
  { name: "PanelLeftClose", slug: "panel-left-close", Icon: PanelLeftClose },
  { name: "PanelLeftOpen", slug: "panel-left-open", Icon: PanelLeftOpen },
  { name: "Search01", slug: "search-01", Icon: Search01 },
  { name: "Settings02", slug: "settings-02", Icon: Settings02 },
  { name: "Sun03", slug: "sun-03", Icon: Sun03 },
  { name: "Moon02", slug: "moon-02", Icon: Moon02 },
  { name: "Delete02", slug: "delete-02", Icon: Delete02 },
] as const;

type TriggerMode = "hover" | "loop" | "path";

export function IconsGallery() {
  const [mode, setMode] = useState<TriggerMode>("hover");
  const [tempo, setTempo] = useState("1");

  return (
    <MotionRoot tempo={Number(tempo)}>
      <div className="not-prose my-5 grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl
            size="sm"
            aria-label="Trigger mode"
            value={mode}
            onChange={(value) => {
              if (value === "hover" || value === "loop" || value === "path") setMode(value);
            }}
            options={[
              { value: "hover", label: "Hover / Tap" },
              { value: "loop", label: "Loop" },
              { value: "path", label: "Path draw" },
            ]}
          />
          <SegmentedControl
            size="sm"
            aria-label="Animation tempo"
            value={tempo}
            onChange={setTempo}
            options={[
              { value: "0.75", label: "Crisp (0.75×)" },
              { value: "1", label: "Default (1×)" },
              { value: "1.35", label: "Relaxed (1.35×)" },
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {ICONS.map(({ name, slug, Icon }) => (
            <AnimateIcon
              key={`${slug}-${mode}`}
              animateOnHover={mode === "hover"}
              animateOnTap={mode === "hover"}
              animate={mode !== "hover"}
              animation={mode === "path" ? "path" : "default"}
              loop={mode !== "hover"}
              loopDelay={900}
              asChild
            >
              <button
                type="button"
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-panel border border-border/70 bg-card p-4 text-foreground transition-colors hover:border-border hover:bg-muted/40",
                  focus,
                )}
              >
                <Icon size={22} />
                <span className="font-mono text-[11px] text-muted-foreground">{name}</span>
              </button>
            </AnimateIcon>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-panel border border-border/70 bg-card/55 p-4">
          <AnimateIcon animateOnHover animateOnTap asChild>
            <Button size="sm" variant="secondary" icon={<Refresh size={15} />}>
              Sync catalog
            </Button>
          </AnimateIcon>
          <AnimateIcon animateOnHover animateOnTap asChild>
            <Button size="sm" variant="secondary" icon={<Notification01 size={15} />}>
              Alerts
            </Button>
          </AnimateIcon>
          <AnimateIcon animateOnHover animateOnTap asChild>
            <Button size="sm" variant="secondary" icon={<Copy01 size={15} />}>
              Copy snippet
            </Button>
          </AnimateIcon>
          <AnimateIcon animateOnHover animateOnTap asChild>
            <Button size="sm" variant="ghost" icon={<Sparkles size={15} />}>
              Run review
            </Button>
          </AnimateIcon>
        </div>
      </div>
    </MotionRoot>
  );
}
