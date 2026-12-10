"use client";

import { cva } from "class-variance-authority";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { getActiveElement } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type WritingAssistantProps = {
  name?: string;
  tagline?: string;
  greeting?: string;
  suggestions?: string[];
  placeholder?: string;
  respond?: (message: string) => string | Promise<string>;
  speech?: "auto" | "simulate";
  dictation?: string;
  className?: string;
};

type Message = { id: number; role: "user" | "assistant"; text: string };

const tokens = (text: string) => text.match(/\s*\S+\s*/g) ?? [];

const sampleReply = (message: string) => {
  const m = message.toLowerCase();
  if (m.includes("remind"))
    return "Hi team, just a friendly nudge: the report is due this Friday. If anything is holding you up, let me know today and we'll sort it out together. Thanks!";
  if (m.includes("shorter") || m.includes("short"))
    return "Here's a tighter version: “Thanks for the quick turnaround – the new draft reads much better. Let's ship it Friday.”";
  if (m.includes("tone"))
    return "I softened the opening and swapped the direct ask for a question, so it sounds friendly but still clear about the deadline.";
  if (m.includes("reply"))
    return "Hi Sam, thanks for the update! Thursday works for me – I'll bring the revised numbers so we can decide on the spot.";
  if (m.includes("email") || m.includes("polish"))
    return "I fixed two typos, split the long second paragraph and moved your main ask to the first line, so it's the first thing they read.";
  return "Got it. Here's a first draft – tell me if it should sound more formal, shorter or more playful, and I'll adjust it.";
};

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult:
    | ((e: {
        resultIndex: number;
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

const LINE = 20;
const FIELD_PAD = 8;

const messageVariants = cva(
  "m-0 text-[13px] leading-5 whitespace-pre-wrap text-foreground/90 [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
  {
    variants: {
      role: {
        user: "max-w-[86%] self-end rounded-lg bg-muted px-2.5 py-1.5 forced-colors:border forced-colors:border-[CanvasText]",
        assistant: "max-w-[94%] self-start",
      },
    },
  },
);

export function WritingAssistant({
  name = "Quill",
  tagline = "Your writing companion.",
  greeting = "What should we write?",
  suggestions = ["Polish my email", "Make it shorter", "Fix the tone", "Draft a reply"],
  placeholder = "Ask anything…",
  respond = sampleReply,
  speech = "auto",
  dictation = "Write a friendly reminder that the report is due on Friday",
  className,
}: WritingAssistantProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [streamed, setStreamed] = useState<{ id: number; words: number } | null>(null);
  const nextId = useRef(1);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recRef = useRef<Recognition | null>(null);
  const finalRef = useRef("");
  const timers = useRef<number[]>([]);
  const gradientId = "ui-wac" + useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      recRef.current?.abort();
    },
    [],
  );

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 4 * LINE + FIELD_PAD)}px`;
    if (listening || getActiveElement() !== el) el.scrollTop = el.scrollHeight;
  }, [draft, interim, listening]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, streamed]);

  const chatting = messages.length > 0;
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    let lastHeight = el.clientHeight;
    const ro = new ResizeObserver(() => {
      if (el.clientHeight < lastHeight) el.scrollTop = el.scrollHeight;
      lastHeight = el.clientHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [chatting]);

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    setDraft("");
    setInterim("");
    const userMsg: Message = { id: nextId.current++, role: "user", text };
    setMessages((m) => [...m, userMsg]);
    setBusy(true);
    let reply: string;
    try {
      const [answer] = await Promise.all([
        Promise.resolve(respond(text)),
        new Promise((r) => later(() => r(null), 700)),
      ]);
      reply = typeof answer === "string" ? answer : String(answer ?? "");
    } catch {
      reply = "Couldn't write a reply – try again.";
    }
    if (!reply.trim()) return setBusy(false);
    const id = nextId.current++;
    setMessages((m) => [...m, { id, role: "assistant", text: reply }]);
    const words = tokens(reply).length;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || words < 2) {
      setStreamed(null);
      setBusy(false);
      return;
    }
    let shown = 0;
    const tick = window.setInterval(() => {
      shown++;
      if (shown <= words) return setStreamed({ id, words: shown });
      window.clearInterval(tick);
      setStreamed(null);
      setBusy(false);
    }, 38);
    timers.current.push(tick);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(draft);
  };

  const finishDictation = (text: string) => {
    setListening(false);
    setInterim("");
    if (text.trim()) {
      setDraft(text.trim());
      later(() => send(text), 450);
    }
  };

  const simulate = () => {
    setListening(true);
    setDraft("");
    const words = dictation.split(/\s+/);
    words.forEach((_, i) =>
      later(() => setInterim(words.slice(0, i + 1).join(" ")), 260 + i * 170),
    );
    later(() => finishDictation(dictation), 260 + words.length * 170 + 500);
  };

  const startListening = () => {
    if (busy) return;
    const Ctor =
      speech === "auto"
        ? ((
            window as unknown as {
              SpeechRecognition?: new () => Recognition;
              webkitSpeechRecognition?: new () => Recognition;
            }
          ).SpeechRecognition ??
          (window as unknown as { webkitSpeechRecognition?: new () => Recognition })
            .webkitSpeechRecognition)
        : undefined;
    if (!Ctor) return simulate();
    const rec = new Ctor();
    rec.lang = navigator.language || "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    finalRef.current = "";
    rec.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalRef.current += r[0].transcript;
        else live += r[0].transcript;
      }
      setInterim(`${finalRef.current}${live}`);
    };
    rec.onerror = (e) => {
      recRef.current = null;
      if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "network")
        simulate();
      else setListening(false);
    };
    rec.onend = () => {
      if (recRef.current !== rec) return;
      recRef.current = null;
      finishDictation(finalRef.current);
    };
    recRef.current = rec;
    setDraft("");
    setInterim("");
    setListening(true);
    try {
      rec.start();
    } catch {
      recRef.current = null;
      simulate();
    }
  };

  const stopListening = () => {
    if (recRef.current) recRef.current.stop();
  };

  const reset = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    recRef.current?.abort();
    recRef.current = null;
    setMessages([]);
    setDraft("");
    setInterim("");
    setListening(false);
    setBusy(false);
    setStreamed(null);
  };

  const shownText = (m: Message) =>
    streamed?.id === m.id ? tokens(m.text).slice(0, streamed.words).join("") : m.text;

  return (
    <div
      data-slot="writing-assistant"
      data-chat={chatting ? "" : undefined}
      className={cn(
        "@container relative box-border flex w-full max-w-[380px] flex-col overflow-hidden rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-foreground antialiased shadow-xs [-webkit-tap-highlight-color:transparent] forced-colors:border-[CanvasText]",
        className,
      )}
    >
      <header
        data-slot="writing-assistant-head"
        className="flex items-center justify-between gap-3 border-b border-border/70 py-3 pe-3 ps-4 @max-[330px]:ps-3"
      >
        <div className="min-w-0">
          <h3
            data-slot="writing-assistant-name"
            className="m-0 flex items-center gap-1.5 text-[13px] leading-5 font-medium text-foreground"
          >
            <svg className="block size-4 flex-none" viewBox="0 0 16 16" aria-hidden="true">
              <defs>
                <linearGradient
                  id={gradientId}
                  x1="2"
                  y1="2"
                  x2="14"
                  y2="14"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop stopColor="var(--ui-pink)" />
                  <stop offset="0.5" stopColor="var(--ui-violet)" />
                  <stop offset="1" stopColor="var(--info)" />
                </linearGradient>
              </defs>
              <path
                fill={`url(#${gradientId})`}
                d="M8 1.5c.3 2.9 1.6 4.2 4.5 4.5-2.9.3-4.2 1.6-4.5 4.5-.3-2.9-1.6-4.2-4.5-4.5 2.9-.3 4.2-1.6 4.5-4.5Z"
              />
              <path
                fill={`url(#${gradientId})`}
                d="M12.25 10c.13 1.3.7 1.87 2 2-1.3.13-1.87.7-2 2-.13-1.3-.7-1.87-2-2 1.3-.13 1.87-.7 2-2Z"
              />
            </svg>
            <span className="min-w-0 truncate" title={name}>
              {name}
            </span>
          </h3>
          <p
            data-slot="writing-assistant-tagline"
            className="m-0 truncate text-xs leading-4 text-muted-foreground"
            title={tagline}
          >
            {tagline}
          </p>
        </div>
        <button
          type="button"
          data-slot="writing-assistant-new"
          className={cn(
            "grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground/75 transition-[opacity,transform,background-color,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-muted/45 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-[34px] [-webkit-tap-highlight-color:transparent]",
            chatting
              ? "pointer-events-auto scale-100 opacity-100"
              : "pointer-events-none scale-[0.8] opacity-0",
          )}
          aria-label="New chat"
          onClick={reset}
          tabIndex={chatting ? 0 : -1}
        >
          <svg
            viewBox="0 0 24 24"
            className="block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-width:1.6]"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </header>

      <div
        data-slot="writing-assistant-body"
        className="relative flex h-[340px] flex-col overflow-hidden"
      >
        <div
          data-slot="writing-assistant-glow"
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 transition-opacity duration-[600ms] ease-out motion-reduce:transition-none",
            chatting ? "opacity-40" : "opacity-100",
          )}
        >
          <span className="absolute -left-[18%] top-[54%] h-[40%] w-[58%] rounded-full bg-[var(--ui-pink)] opacity-[0.13] blur-[36px] dark:opacity-[0.14] motion-safe:animate-[pulse-soft_6s_ease-in-out_infinite]" />
          <span className="absolute -right-[16%] top-[46%] h-[42%] w-[54%] rounded-full bg-[var(--ui-violet)] opacity-[0.13] blur-[36px] dark:opacity-[0.14] motion-safe:animate-[pulse-soft_7s_ease-in-out_700ms_infinite]" />
          <span className="absolute left-[22%] -bottom-[22%] h-[40%] w-[62%] rounded-full bg-info opacity-[0.13] blur-[36px] dark:opacity-[0.14] motion-safe:animate-[pulse-soft_5.5s_ease-in-out_300ms_infinite]" />
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col justify-end overflow-hidden">
          {chatting ? (
            <div
              data-slot="writing-assistant-messages"
              ref={listRef}
              aria-live="polite"
              className="relative flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pt-4 pb-3.5 no-scrollbar [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(transparent,#000_16px,#000_calc(100%-12px),transparent)] [-webkit-mask-image:linear-gradient(transparent,#000_16px,#000_calc(100%-12px),transparent)] @max-[330px]:px-3"
            >
              {messages.map((m) => (
                <p
                  key={m.id}
                  data-slot="writing-assistant-message"
                  data-role={m.role}
                  className={messageVariants({ role: m.role })}
                  dir="auto"
                >
                  {shownText(m)}
                </p>
              ))}
              {busy && !streamed && messages[messages.length - 1]?.role === "user" && (
                <p
                  data-slot="writing-assistant-typing"
                  className={cn(messageVariants({ role: "assistant" }), "text-muted-foreground")}
                  aria-label="Writing"
                >
                  <span className="relative inline-block" aria-hidden="true">
                    Writing…
                    <span className="pointer-events-none absolute inset-0 whitespace-nowrap bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.82)_50%,transparent_62%)] bg-[length:300%_100%] bg-no-repeat bg-clip-text text-transparent dark:bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.95)_50%,transparent_62%)] motion-safe:animate-[shimmer_1.3s_linear_infinite] motion-reduce:hidden">
                      Writing…
                    </span>
                  </span>
                </p>
              )}
            </div>
          ) : (
            <div
              data-slot="writing-assistant-welcome"
              className="relative grid grid-cols-[minmax(0,1fr)] gap-3 p-4 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both @max-[330px]:px-3"
            >
              <p
                data-slot="writing-assistant-greeting"
                className="m-0 text-[15px] leading-6 font-medium text-foreground [overflow-wrap:anywhere]"
                dir="auto"
              >
                {greeting}
              </p>
              {suggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.map((s, i) => (
                    <button
                      key={`${i}-${s}`}
                      type="button"
                      data-slot="writing-assistant-chip"
                      className="max-w-full cursor-pointer truncate rounded-sm border border-border/70 bg-card/70 px-2.5 py-1 text-[13px] leading-5 font-medium whitespace-nowrap text-muted-foreground transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-muted/60 hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:px-3 [@media(pointer:coarse)]:py-[7px] [-webkit-tap-highlight-color:transparent] forced-colors:border-[ButtonText]"
                      title={s}
                      dir="auto"
                      onClick={() => send(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <form
          data-slot="writing-assistant-composer"
          className="relative m-0 flex flex-none items-end gap-1 pt-1.5 pe-2.5 pb-2.5 ps-4 @max-[330px]:ps-3"
          onSubmit={onSubmit}
        >
          <div
            data-slot="writing-assistant-field"
            className="me-1 flex min-w-0 flex-1"
            data-listening={listening ? "" : undefined}
          >
            <textarea
              ref={inputRef}
              data-slot="writing-assistant-input"
              rows={1}
              value={listening ? interim : draft}
              readOnly={listening}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(draft);
                }
              }}
              placeholder={listening ? "Listening…" : placeholder}
              aria-label="Message"
              dir="auto"
              className={cn(
                "m-0 block h-7 min-w-0 flex-1 resize-none overflow-y-auto border-0 bg-transparent px-0 py-1 font-sans text-[13px] leading-5 caret-info outline-none no-scrollbar [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(transparent,#000_4px)] [-webkit-mask-image:linear-gradient(transparent,#000_4px)] placeholder:text-muted-foreground/60 placeholder:opacity-100 focus-visible:outline-none [@media(pointer:coarse)]:py-[7px]",
                listening ? "text-muted-foreground" : "text-foreground",
              )}
            />
          </div>
          <button
            type="button"
            data-slot="writing-assistant-mic"
            className={cn(
              "relative grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 p-0 transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] enabled:active:scale-[0.94] disabled:cursor-default disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-[34px] [-webkit-tap-highlight-color:transparent]",
              listening
                ? "bg-info-soft text-info hover:bg-info-soft hover:text-info"
                : "bg-transparent text-muted-foreground/75 enabled:hover:bg-muted/45 enabled:hover:text-foreground",
            )}
            data-listening={listening ? "" : undefined}
            aria-pressed={listening}
            aria-label={listening ? "Stop dictation" : "Dictate"}
            onClick={listening ? stopListening : startListening}
            disabled={busy && !listening}
          >
            <span
              className={cn(
                "pointer-events-none absolute inset-0 rounded-sm border border-info/40 ring-2 ring-info/20 transition-opacity duration-200",
                listening
                  ? "opacity-100 motion-safe:animate-[pulse-soft_1.6s_ease-in-out_infinite]"
                  : "opacity-0",
              )}
              aria-hidden="true"
            />
            {listening ? (
              <span className="relative flex h-3 items-center gap-0.5" aria-hidden="true">
                <i className="h-full w-0.5 origin-center rounded-[1px] bg-current motion-safe:animate-[scale-y_550ms_ease-in-out_infinite_alternate] motion-reduce:scale-y-[0.7]" />
                <i
                  style={{ animationDelay: "-180ms" }}
                  className="h-full w-0.5 origin-center rounded-[1px] bg-current motion-safe:animate-[scale-y_550ms_ease-in-out_infinite_alternate] motion-reduce:scale-y-[0.7]"
                />
                <i
                  style={{ animationDelay: "-360ms" }}
                  className="h-full w-0.5 origin-center rounded-[1px] bg-current motion-safe:animate-[scale-y_550ms_ease-in-out_infinite_alternate] motion-reduce:scale-y-[0.7]"
                />
              </span>
            ) : (
              <svg
                viewBox="0 0 24 24"
                className="relative block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.6]"
                aria-hidden="true"
              >
                <path d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3ZM6 11.5a6 6 0 0 0 12 0M12 17.5v3" />
              </svg>
            )}
          </button>
          {draft && !listening && (
            <button
              type="submit"
              data-slot="writing-assistant-send"
              className="grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-primary p-0 text-primary-foreground transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] enabled:active:scale-[0.94] disabled:cursor-default disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[280ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both motion-reduce:transition-none [@media(pointer:coarse)]:size-[34px] [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[ButtonText]"
              aria-label="Send"
              disabled={busy}
            >
              <svg
                viewBox="0 0 24 24"
                className="block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8]"
                aria-hidden="true"
              >
                <path d="M12 19V5.5M6 11c0 0 4.4-6 6-6s6 6 6 6" />
              </svg>
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
