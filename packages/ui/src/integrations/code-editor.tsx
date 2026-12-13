"use client";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { useMemo } from "react";
import { useControllableState } from "../hooks/use-controllable-state";
export function CodeEditor({
  label,
  value,
  defaultValue = "",
  onChange,
  language = "typescript",
  readOnly = false,
  dark = false,
  height = "18rem",
}: {
  label: string;
  value?: string;
  defaultValue?: string;
  onChange?: (code: string) => void;
  language?: "typescript" | "javascript" | "text";
  readOnly?: boolean;
  dark?: boolean;
  height?: string;
}) {
  const [code, edit] = useControllableState({ value, defaultValue, onChange });
  const extensions = useMemo(
    () =>
      language === "text" ? [] : [javascript({ typescript: language === "typescript", jsx: true })],
    [language],
  );
  return (
    <div
      dir="ltr"
      className="min-w-0 overflow-hidden rounded-control border border-input text-sm focus-within:border-ring"
    >
      <CodeMirror
        aria-label={label}
        value={code}
        onChange={edit}
        readOnly={readOnly}
        indentWithTab={false}
        height={height}
        theme={dark ? "dark" : "light"}
        extensions={extensions}
        onCreateEditor={(view) => view.contentDOM.setAttribute("aria-label", label)}
      />
    </div>
  );
}
