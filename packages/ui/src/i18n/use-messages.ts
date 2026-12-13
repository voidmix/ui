import { useContext } from "react";
import { LocaleContext, isChineseLocale } from "../internal/locale";
import { en } from "./en-US";
import { zh } from "./zh-CN";

export function useComposerMessages() {
  const { locale, messages } = useContext(LocaleContext);
  const chinese = isChineseLocale(locale);
  return (key: keyof typeof en, englishFallback?: string) =>
    messages[key] ?? (chinese ? zh[key] : (englishFallback ?? en[key]));
}
