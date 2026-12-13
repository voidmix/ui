"use client";
import { isChineseLocale } from "../internal/is-chinese-locale";
import { useSchedule } from "../internal/use-schedule";

import { useId, useState, type ReactNode } from "react";
import { copyText } from "../internal/copy-text";
import { cn } from "../lib/utils";
import { useVoidmix } from "../ui/voidmix-provider";
import { focus } from "../ui/control-styles";

export type HeroSectionProps = {
  badge?: string;
  title?: string;
  description?: string;
  installCommand?: string;
  /** Omit for the built-in showcase, or pass null to hide it. */
  preview?: ReactNode;
  primaryLabel?: string;
  secondaryLabel?: string;
  onPrimaryClick?: () => void;
  onSecondaryClick?: () => void;
  className?: string;
};

export function HeroSection(props: HeroSectionProps) {
  const { locale } = useVoidmix();
  const zh = isChineseLocale(locale);
  const {
    badge = zh ? "v2.4 · shadcn 组件库已上线" : "v2.4 · Full shadcn registry live",
    title = zh ? "为智能体应用打造的组件库。" : "The component kit for autonomous agent products.",
    description = zh
      ? "使用 Base UI 和 Tailwind CSS v4 构建审批流程、调用链视图、终端和工作区。"
      : "Ship production approvals, traces, terminals, and full-page workspaces with Base UI primitives and Tailwind CSS v4—zero Radix lock-in.",
    installCommand = "bunx shadcn@latest add https://ui.voidmix.com/r/approval-card.json",
    preview,
    primaryLabel = zh ? "开始使用" : "Get started",
    secondaryLabel = zh ? "浏览组件" : "Browse catalog",
    onPrimaryClick,
    onSecondaryClick,
    className,
  } = props;
  const schedule = useSchedule();

  const [copied, setCopied] = useState(false);

  function handleCopy() {
    void copyText(installCommand).then((ok) => {
      if (!ok) return;
      setCopied(true);
      schedule.delay(() => setCopied(false), 1600);
    });
  }

  return (
    <section
      data-slot="hero-section"
      className={cn(
        "@container/hero mx-auto w-full max-w-[960px] overflow-hidden rounded-panel border border-border bg-card text-foreground shadow-card",
        className,
      )}
    >
      <div className="px-6 pt-10 pb-8 text-center @min-[600px]/hero:px-10 @min-[600px]/hero:pt-12">
        {badge && (
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1 font-mono text-[11px] font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            {badge}
          </span>
        )}

        <h1 className="mx-auto mt-4 max-w-[640px] text-3xl leading-tight font-semibold tracking-tight text-balance text-foreground @min-[600px]/hero:text-4xl">
          {title}
        </h1>

        <p className="mx-auto mt-3 max-w-[540px] text-sm leading-6 text-muted-foreground">
          {description}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onPrimaryClick}
            className={cn(
              "inline-flex h-9 cursor-pointer items-center justify-center rounded-control bg-primary px-4 text-xs font-medium text-primary-foreground shadow-xs transition-opacity hover:opacity-92",
              focus,
            )}
          >
            {primaryLabel}
          </button>
          <button
            type="button"
            onClick={onSecondaryClick}
            className={cn(
              "inline-flex h-9 cursor-pointer items-center justify-center rounded-control border border-border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-muted",
              focus,
            )}
          >
            {secondaryLabel}
          </button>
        </div>

        {installCommand && (
          <div className="mx-auto mt-5 max-w-[520px]">
            <button
              type="button"
              onClick={handleCopy}
              title={zh ? "复制安装命令" : "Copy install command"}
              className={cn(
                "group flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-control border border-border bg-muted/35 px-3 text-left font-mono text-xs text-foreground transition-colors hover:bg-muted/65",
                focus,
              )}
            >
              <span className="truncate">
                <span className="mr-1.5 text-muted-foreground">$</span>
                {installCommand}
              </span>
              <span className="shrink-0 font-sans text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                {copied ? (zh ? "已复制" : "Copied") : zh ? "复制" : "Copy"}
              </span>
            </button>
          </div>
        )}
      </div>

      {preview === undefined ? <DefaultPreview zh={zh} /> : preview}
    </section>
  );
}

const tabs = ["approvals", "traces", "sandbox"] as const;
const samples = {
  approvals: [
    {
      label: ["Pending reviews", "待审批"],
      metric: ["3", "3"],
      note: ["1 high-risk deploy", "1 次高风险部署"],
      tone: "text-warning",
    },
    {
      label: ["Median review time", "审批耗时中位数"],
      metric: ["14 s", "14 秒"],
      note: ["-62% this week", "本周下降 62%"],
      tone: "text-success",
    },
    {
      label: ["Auto-approved reads", "自动批准的读取操作"],
      metric: ["1,428", "1,428"],
      note: ["Zero policy violations", "无违规操作"],
      tone: "text-muted-foreground",
    },
  ],
  traces: [
    {
      label: ["Span latency (p95)", "调用耗时 (p95)"],
      metric: ["41 ms", "41 毫秒"],
      note: ["3 edge regions", "3 个边缘区域"],
      tone: "text-info",
    },
    {
      label: ["Tool call accuracy", "工具调用准确率"],
      metric: ["99.4%", "99.4%"],
      note: ["Schema validated", "已通过结构校验"],
      tone: "text-success",
    },
    {
      label: ["Replayable runs", "可回放的运行记录"],
      metric: ["100%", "100%"],
      note: ["Deterministic snapshots", "可复现的快照"],
      tone: "text-muted-foreground",
    },
  ],
  sandbox: [
    {
      label: ["Cold boot", "冷启动"],
      metric: ["180 ms", "180 毫秒"],
      note: ["Isolated microVM", "独立微型虚拟机"],
      tone: "text-success",
    },
    {
      label: ["Active runners", "运行中的执行器"],
      metric: ["12", "12"],
      note: ["Auto-scaling enabled", "已开启自动扩缩容"],
      tone: "text-info",
    },
    {
      label: ["Egress policy", "出站策略"],
      metric: ["Strict", "严格"],
      note: ["Allowlist enforced", "仅允许访问白名单地址"],
      tone: "text-muted-foreground",
    },
  ],
} as const;

function DefaultPreview({ zh }: { zh: boolean }) {
  const language = zh ? 1 : 0;
  const id = useId();
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]>("approvals");
  return (
    <div className="border-t border-border bg-muted/25 px-4 pt-4 pb-5 @min-[600px]/hero:px-8">
      <div className="overflow-hidden rounded-lg border border-border bg-background shadow-xs dark:bg-card">
        <div className="flex items-center justify-between gap-2 overflow-x-auto border-b border-border bg-muted/40 px-3.5 py-2">
          <div className="hidden items-center gap-1.5 @min-[360px]/hero:flex" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
          </div>
          <div
            role="tablist"
            aria-label={zh ? "功能预览" : "Preview showcase tabs"}
            className="inline-flex items-center gap-0.5 rounded-control bg-muted p-0.5"
          >
            {tabs.map((tab, index) => (
              <button
                key={zh ? { approvals: "审批", traces: "调用链", sandbox: "沙箱" }[tab] : tab}
                type="button"
                role="tab"
                id={id + "-" + tab}
                aria-controls={id}
                tabIndex={activeTab === tab ? 0 : -1}
                aria-selected={activeTab === tab}
                onKeyDown={(event) => {
                  const next =
                    event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? tabs.length - 1
                        : event.key === "ArrowRight"
                          ? (index + 1) % tabs.length
                          : event.key === "ArrowLeft"
                            ? (index + tabs.length - 1) % tabs.length
                            : -1;
                  if (next < 0) return;
                  event.preventDefault();
                  const target =
                    event.currentTarget.parentElement?.querySelectorAll("button")[next];
                  target?.focus();
                  setActiveTab(tabs[next]!);
                }}
                data-active={activeTab === tab || undefined}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "h-6 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2.5 text-[11px] font-medium capitalize text-muted-foreground transition-colors hover:text-foreground data-[active]:bg-card data-[active]:text-foreground data-[active]:shadow-xs",
                  focus,
                )}
              >
                {zh ? { approvals: "审批", traces: "调用链", sandbox: "沙箱" }[tab] : tab}
              </button>
            ))}
          </div>
          <span className="ms-2 shrink-0 text-[10px] text-muted-foreground">
            {zh ? "示例" : "Demo"}
          </span>
        </div>

        <div
          role="tabpanel"
          id={id}
          aria-labelledby={id + "-" + activeTab}
          tabIndex={0}
          className="grid grid-cols-1 gap-3 p-4 text-left text-xs @min-[540px]/hero:grid-cols-3"
        >
          {samples[activeTab].map(({ label, metric, note, tone }) => (
            <div key={label[0]} className="rounded-control border border-border bg-card p-3">
              <div className="text-[11px] text-muted-foreground">{label[language]}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-foreground">
                {metric[language]}
              </div>
              <div className={cn("mt-1 text-[11px]", tone)}>{note[language]}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
