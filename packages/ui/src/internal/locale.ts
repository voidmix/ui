import { createContext, useContext } from "react";
export type VoidmixMessages = Partial<
  Record<
    | "all"
    | "running"
    | "waiting"
    | "failed"
    | "mission"
    | "inbox"
    | "approve"
    | "reject"
    | "retry"
    | "deny"
    | "failure"
    | "send"
    | "prompt"
    | "placeholder"
    | "approved"
    | "denied"
    | "expired"
    | "showAgents"
    | "agents"
    | "dismiss"
    | "recap"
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
