"use client";

import { AnimateIcon } from "@animate-ui/react/icons";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Check } from "../icons/check";
import { Copy01 } from "../icons/copy-01";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { copyText } from "../internal/copy-text";

export type CodeBlockProps = {
  code: string;
  language?: string;
  filename?: string;
  showLineNumbers?: boolean;
  highlightLines?: number[];
  wrap?: boolean;
  maxHeight?: number | string;
  copyable?: boolean;
  onCopy?: (code: string) => void;
  className?: string;
  style?: CSSProperties;
};

type Kind = "com" | "str" | "kw" | "num" | "lit" | "fn" | "key" | "var";
type Token = [Kind | null, string];

const TOKEN_CLASSES: Record<Kind, string> = {
  com: "text-muted-foreground/75",
  str: "text-[var(--ui-teal)]",
  kw: "text-[var(--ui-violet)]",
  num: "text-warning",
  lit: "text-warning",
  fn: "text-info",
  key: "text-foreground",
  var: "text-info",
};

export function CodeBlock({
  code,
  language,
  filename,
  showLineNumbers = false,
  highlightLines,
  wrap = false,
  maxHeight,
  copyable = true,
  onCopy,
  className,
  style,
}: CodeBlockProps) {
  const source = typeof code === "string" ? code : code == null ? "" : String(code);
  const shown = source.replace(/\r\n?/g, "\n").replace(/\n$/, "");
  const lang = resolve(language);
  const lines = useMemo(() => toLines(tokenize(shown, lang)), [shown, lang]);
  const marked = useMemo(
    () => new Set(Array.isArray(highlightLines) ? highlightLines : []),
    [highlightLines],
  );
  const label = filename || languageName(language);

  const scroller = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  const [copied, setCopied] = useState(false);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const check = () =>
      setScrolls(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
    check();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [shown, wrap, maxHeight, showLineNumbers]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1400);
    return () => window.clearTimeout(t);
  }, [copied]);

  const copy = () => {
    void copyText(source).then((ok) => {
      if (!ok) return;
      setCopied(true);
      onCopy?.(source);
    });
  };

  const header = !!label || copyable;
  const digits = String(lines.length).length;

  return (
    <figure
      data-slot="code-block"
      data-wrap={wrap || undefined}
      data-numbers={showLineNumbers || undefined}
      style={{ ...style, ["--code-digits" as string]: digits }}
      className={cn(
        "relative m-0 flex min-w-0 flex-col rounded-lg border border-border/80 bg-background font-sans text-[13.5px] leading-5 text-foreground antialiased dark:bg-card",
        className,
      )}
    >
      {header && (
        <figcaption className="flex h-9 flex-none items-center gap-2 border-b border-border/70 pr-1.5 pl-3.5">
          <span
            className="min-w-0 flex-1 truncate text-[12.5px] leading-4 font-medium text-muted-foreground"
            dir="auto"
            title={label || undefined}
          >
            {label}
          </span>
          {copyable && (
            <AnimateIcon animateOnHover animateOnTap asChild>
              <button
                type="button"
                data-copied={copied || undefined}
                aria-label={copied ? "Copied" : "Copy code"}
                title={copied ? "Copied" : "Copy code"}
                onClick={copy}
                className={cn(
                  "relative grid size-[26px] flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 transition-colors duration-150 hover:bg-foreground/6 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-1.5 [@media(pointer:coarse)]:after:content-['']",
                  copied ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute grid place-items-center transition-[opacity,transform,filter] duration-200 ease-out motion-reduce:transition-none",
                    copied && "scale-60 opacity-0 blur-[2px]",
                  )}
                >
                  <Copy01 size={15} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute grid place-items-center transition-[opacity,transform,filter] duration-200 ease-out motion-reduce:transition-none",
                    copied ? "scale-100 opacity-100 blur-none" : "scale-60 opacity-0 blur-[2px]",
                  )}
                >
                  <Check animate={copied} size={15} strokeWidth={2} aria-hidden="true" />
                </span>
              </button>
            </AnimateIcon>
          )}
        </figcaption>
      )}
      {copyable && (
        <span className="sr-only" role="status">
          {copied ? "Copied" : ""}
        </span>
      )}
      <div
        ref={scroller}
        style={maxHeight != null ? { maxHeight } : undefined}
        tabIndex={scrolls ? 0 : undefined}
        role={scrolls ? "region" : undefined}
        aria-label={scrolls ? `${label || "Code"}, code` : undefined}
        className={cn(
          "relative min-h-0 min-w-0 flex-1 overflow-auto overscroll-x-contain [scrollbar-color:color-mix(in_srgb,var(--foreground)_20%,transparent)_transparent] [scrollbar-width:thin] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
          header ? "rounded-b-lg" : "rounded-lg",
        )}
      >
        <pre
          dir="ltr"
          className="m-0 py-2.5 text-left font-mono text-[12.5px] leading-5 text-foreground [tab-size:2]"
        >
          <code className={cn("block min-w-full font-mono", wrap ? "w-auto" : "w-max")}>
            {lines.map((line, i) => {
              const isMarked = marked.has(i + 1);
              return (
                <span
                  key={i}
                  data-marked={isMarked || undefined}
                  className={cn(
                    "flex min-h-5 px-3.5",
                    showLineNumbers && "pl-0",
                    isMarked && "bg-info/10 shadow-[inset_2px_0_0_var(--info)]",
                  )}
                >
                  {showLineNumbers && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "sticky left-0 z-1 min-w-[calc(var(--code-digits,2)*1ch+30px)] flex-none bg-background pr-3.5 pl-4 text-right tabular-nums select-none dark:bg-card",
                        isMarked
                          ? "text-muted-foreground shadow-[inset_2px_0_0_var(--info)] [background-image:linear-gradient(color-mix(in_srgb,var(--info)_10%,transparent),color-mix(in_srgb,var(--info)_10%,transparent))]"
                          : "text-muted-foreground",
                      )}
                    >
                      {i + 1}
                    </span>
                  )}
                  <span
                    className={cn(
                      wrap
                        ? "min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]"
                        : "flex-[1_0_auto] whitespace-pre",
                    )}
                  >
                    {line.map(([kind, text], j) =>
                      kind ? (
                        <span key={j} className={TOKEN_CLASSES[kind]}>
                          {text}
                        </span>
                      ) : (
                        text
                      ),
                    )}
                  </span>
                </span>
              );
            })}
          </code>
        </pre>
      </div>
    </figure>
  );
}

type Lang = "js" | "json" | "bash" | "python";

const ALIASES: Record<string, Lang> = {
  ts: "js",
  tsx: "js",
  typescript: "js",
  js: "js",
  jsx: "js",
  javascript: "js",
  mjs: "js",
  cjs: "js",
  json: "json",
  jsonc: "json",
  bash: "bash",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  console: "bash",
  python: "python",
  py: "python",
};

const NAMES: Record<string, string> = {
  ts: "TypeScript",
  typescript: "TypeScript",
  tsx: "TSX",
  js: "JavaScript",
  javascript: "JavaScript",
  jsx: "JSX",
  mjs: "JavaScript",
  cjs: "JavaScript",
  json: "JSON",
  jsonc: "JSON",
  bash: "Bash",
  sh: "Shell",
  shell: "Shell",
  zsh: "Zsh",
  console: "Terminal",
  python: "Python",
  py: "Python",
};

const resolve = (language?: string): Lang | null =>
  language ? (ALIASES[language.toLowerCase()] ?? null) : null;
const languageName = (language?: string) =>
  language ? (NAMES[language.toLowerCase()] ?? language) : "";

const END = "(?![\\s\\S])";
const BLOCK_COMMENT = `\\/\\*[\\s\\S]*?(?:\\*\\/|${END})`;

const RULES: Record<Lang, [Kind, string][]> = {
  js: [
    ["com", `\\/\\/[^\\n]*|${BLOCK_COMMENT}`],
    ["str", `"(?:[^"\\\\\\n]|\\\\.)*"?|'(?:[^'\\\\\\n]|\\\\.)*'?|\`(?:[^\`\\\\]|\\\\[\\s\\S])*\`?`],
    ["num", `\\b0[xXbBoO][\\da-fA-F_]+n?\\b|\\b\\d[\\d_]*(?:\\.\\d+)?(?:[eE][+-]?\\d+)?n?\\b`],
    ["lit", `\\b(?:true|false|null|undefined|NaN|Infinity)\\b`],
    [
      "kw",
      `\\b(?:abstract|as|async|await|break|case|catch|class|const|continue|debugger|declare|default|delete|do|else|enum|export|extends|finally|for|from|function|if|implements|import|in|instanceof|interface|keyof|let|new|of|private|protected|public|readonly|return|satisfies|static|super|switch|this|throw|try|type|typeof|var|void|while|with|yield)\\b`,
    ],
    ["fn", `(?<![\\w$])[A-Za-z_$][\\w$]*(?=\\s*\\()`],
  ],
  json: [
    ["com", `\\/\\/[^\\n]*|${BLOCK_COMMENT}`],
    ["key", `"(?:[^"\\\\\\n]|\\\\.)*"(?=\\s*:)`],
    ["str", `"(?:[^"\\\\\\n]|\\\\.)*"?`],
    ["num", `-?\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b`],
    ["lit", `\\b(?:true|false|null)\\b`],
  ],
  bash: [
    ["com", `(?<![^\\s;|&(])#[^\\n]*`],
    ["str", `"(?:[^"\\\\]|\\\\[\\s\\S])*"?|'[^']*'?`],
    ["var", `\\$\\{[^}\\n]*\\}?|\\$[A-Za-z_]\\w*|\\$[0-9@#?*$!-]`],
    [
      "kw",
      `\\b(?:if|then|else|elif|fi|for|in|do|done|while|until|case|esac|function|return|export|local|readonly|unset|exit)\\b`,
    ],
    ["fn", `(?<=^[ \\t]*|[|;&(][ \\t]*)[A-Za-z_.\\/~][\\w.\\/~+-]*(?![\\w=])`],
  ],
  python: [
    ["com", `#[^\\n]*`],
    [
      "str",
      `(?:\\b[rRbBuUfF]{1,2})?(?:"""[\\s\\S]*?(?:"""|${END})|'''[\\s\\S]*?(?:'''|${END})|"(?:[^"\\\\\\n]|\\\\.)*"?|'(?:[^'\\\\\\n]|\\\\.)*'?)`,
    ],
    ["fn", `@[A-Za-z_][\\w.]*`],
    ["num", `\\b0[xXoObB][\\da-fA-F_]+\\b|\\b\\d[\\d_]*(?:\\.\\d+)?(?:[eE][+-]?\\d+)?j?\\b`],
    ["lit", `\\b(?:True|False|None|self|cls)\\b`],
    [
      "kw",
      `\\b(?:and|as|assert|async|await|break|case|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|match|nonlocal|not|or|pass|raise|return|try|while|with|yield)\\b`,
    ],
    ["fn", `\\b[A-Za-z_]\\w*(?=\\s*\\()`],
  ],
};

const compiled = new Map<Lang, { re: RegExp; kinds: Kind[] }>();
function grammar(lang: Lang) {
  let g = compiled.get(lang);
  if (!g) {
    const rules = RULES[lang];
    g = {
      re: new RegExp(rules.map(([, p]) => `(${p})`).join("|"), "gm"),
      kinds: rules.map(([k]) => k),
    };
    compiled.set(lang, g);
  }
  return g;
}

function tokenize(text: string, lang: Lang | null): Token[] {
  if (!lang || !text) return [[null, text]];
  const { re, kinds } = grammar(lang);
  re.lastIndex = 0;
  const out: Token[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (!m[0]) {
      re.lastIndex++;
      continue;
    }
    if (m.index > last) out.push([null, text.slice(last, m.index)]);
    const group = m.findIndex((g, i) => i > 0 && g !== undefined);
    out.push([kinds[group - 1] ?? null, m[0]]);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push([null, text.slice(last)]);
  return out;
}

function toLines(tokens: Token[]): Token[][] {
  const lines: Token[][] = [[]];
  for (const [kind, text] of tokens) {
    text.split("\n").forEach((part, i) => {
      if (i) lines.push([]);
      if (part) lines[lines.length - 1].push([kind, part]);
    });
  }
  return lines;
}
