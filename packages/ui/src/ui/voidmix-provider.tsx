"use client";
import { isChineseLocale } from "../internal/locale";
import { type ReactNode, useContext, useMemo } from "react";
import { LocaleContext, type VoidmixMessages, type VoidmixSettings } from "../internal/locale";
export type { VoidmixMessages, VoidmixSettings };
export type VoidmixProviderProps = Partial<VoidmixSettings> & { children: ReactNode };

const zh = {
  all: "全部",
  running: "运行中",
  waiting: "待处理",
  failed: "失败",
  mission: "任务中心",
  inbox: "收件箱",
  approve: "批准",
  deny: "拒绝",
  reject: "拒绝",
  retry: "重试",
  failure: "操作失败，请重试。",
  send: "发送消息",
  prompt: "快捷对话输入框",
  placeholder: "询问当前页面的内容…",
  approved: "已批准",
  denied: "已拒绝",
  expired: "已过期",
  showAgents: "筛选智能体",
  agents: "智能体",
  dismiss: "忽略",
  recap: "最近动态",
  alwaysAllow: "始终允许此操作",
  always: "始终允许",
  edit: "编辑",
  refresh: "重新获取",
  expiresIn: "剩余 ",
  low: "低风险",
  medium: "中风险",
  high: "高风险",
  riskSuffix: "",
  pauseHint: "。悬停或聚焦时暂停倒计时。",
  justNow: "刚刚",
} satisfies VoidmixMessages;
export function VoidmixProvider({
  children,
  locale,
  timeZone,
  dir,
  messages,
}: VoidmixProviderProps) {
  const parent = useContext(LocaleContext);
  const value = useMemo(() => {
    const selected = locale ?? parent.locale;
    const defaults =
      selected === parent.locale ? parent.messages : isChineseLocale(selected) ? zh : {};
    return {
      locale: selected,
      timeZone: timeZone ?? parent.timeZone,
      dir: dir ?? parent.dir,
      messages: { ...defaults, ...messages },
    };
  }, [parent, locale, timeZone, dir, messages]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useVoidmix() {
  const settings = useContext(LocaleContext);
  return useMemo(() => {
    const { locale, timeZone } = settings;
    return {
      ...settings,
      formatNumber: (value: number, options?: Intl.NumberFormatOptions) =>
        new Intl.NumberFormat(locale, options).format(value),
      formatDate: (value: number | Date, options?: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(locale, { timeZone, ...options }).format(value),
      formatRelative: (value: number, unit: Intl.RelativeTimeFormatUnit) =>
        new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(value, unit),
    };
  }, [settings]);
}
