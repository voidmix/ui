import type { en } from "../i18n/en-US";
import { createContext, useContext } from "react";
export type VoidmixMessages = Partial<
  Record<
    | keyof typeof en
    | "all"
    | "running"
    | "waiting"
    | "failed"
    | "mission"
    | "inbox"
    | "approve"
    | "reject"
    | "deny"
    | "prompt"
    | "placeholder"
    | "approved"
    | "denied"
    | "expired"
    | "showAgents"
    | "agents"
    | "dismiss"
    | "recap"
    | "alwaysAllow"
    | "always"
    | "edit"
    | "refresh"
    | "expiresIn"
    | "low"
    | "medium"
    | "high"
    | "riskSuffix"
    | "pauseHint"
    | "justNow",
    string
  >
>;
export type VoidmixSettings = {
  locale: string;
  timeZone: string;
  dir: "ltr" | "rtl";
  messages: VoidmixMessages;
};
export const LocaleContext = createContext<VoidmixSettings>({
  locale: "en-US",
  timeZone: "UTC",
  dir: "ltr",
  messages: {},
});
export const useMessages = () => useContext(LocaleContext).messages;

export const isChineseLocale = (locale: string) => /^zh(?:-|$)/i.test(locale);
