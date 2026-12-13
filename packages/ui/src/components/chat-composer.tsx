"use client";
import { useComposerMessages } from "../i18n/use-messages";
import { prefersReducedMotion } from "../internal/reduced-motion";
import { useSchedule } from "../internal/use-schedule";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type ComponentType,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useOutsidePointerDown } from "../hooks/use-outside-pointer-down";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { useComposerDelivery } from "../internal/use-composer-delivery";
import { cn } from "../lib/utils";
import { ClaudeLogo } from "../internal/model-logos";
import { SlackLogo, GmailLogo, ClickUpLogo } from "../internal/chat-logos";
import { MicIcon, ArrowUpIcon, ChevronIcon } from "../internal/inline-icons";

type Step = "idle" | "loading" | "done";

export type ChatModel = {
  id: string;
  name: string;
  description: string;
  Logo?: ComponentType;
};

export type ChatComposerProps = {
  value?: string;
  onValueChange?: (value: string) => void;
  allowEmpty?: boolean;
  sendDisabled?: boolean;
  placeholder?: string;
  tray?: boolean;
  /** Hide the sample actions and supply application tools instead. */
  tools?: ReactNode;
  model?: string;
  models?: ChatModel[];
  loadMs?: number;
  dictation?: string;
  /** Returning false keeps the draft when the host cannot accept a message. */
  onSend?: (message: string, details: { model: string }) => unknown;
  onModelChange?: (model: ChatModel) => void;
  onAttach?: () => void;
  onConnectApps?: () => void;
  onRequestApproval?: () => void;
  onSelectProject?: () => void;
};

export const defaultModels: ChatModel[] = [
  {
    id: "auto",
    name: "Auto",
    description: "Picks the best model for each task",
    Logo: () => <SparklesIcon />,
  },
  {
    id: "claude",
    name: "Claude",
    description: "Thoughtful writing and code",
    Logo: () => <ClaudeLogo />,
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    description: "Quick answers for everyday tasks",
    Logo: () => <ChatGPTLogo />,
  },
];

const TRACE = 16;
const silentTrace = () => Array.from({ length: TRACE }, () => 0);

const MAX_LINES = 4;

const ICON_BTN_CLS =
  "grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-muted/60 hover:text-foreground active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-[34px] [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none forced-colors:border forced-colors:border-[ButtonText]";

const SEND_BTN_CLS =
  "ms-0.5 grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-primary p-0 text-primary-foreground transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:enabled:bg-primary/90 active:enabled:scale-[0.94] disabled:cursor-default disabled:bg-muted disabled:text-muted-foreground/50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-[34px] [&_svg]:block [&_svg]:size-4 forced-colors:border forced-colors:border-[ButtonText]";

const SHIMMER_BASE_CLS =
  "relative after:pointer-events-none after:absolute after:inset-0 after:whitespace-nowrap after:text-transparent after:bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.82)_50%,transparent_62%)] dark:after:bg-[linear-gradient(90deg,transparent_38%,#ffffff_50%,transparent_62%)] after:bg-[length:300%_100%] after:bg-[position:100%_0] after:bg-no-repeat after:bg-clip-text after:content-[attr(data-text)]";

export function ChatComposer({
  value,
  onValueChange,
  allowEmpty = false,
  sendDisabled = false,
  placeholder,
  tools,
  model: controlledModel,
  tray = tools === undefined,
  models = defaultModels,
  loadMs = 1300,
  dictation = "Draft a short update for the team about this week's progress",
  onSend,
  onModelChange,
  onAttach,
  onConnectApps,
  onRequestApproval,
  onSelectProject,
}: ChatComposerProps) {
  const t = useComposerMessages();
  const delivery = useComposerDelivery({
    value,
    defaultValue: "",
    onChange: onValueChange,
  });

  const { text: message, edit: setMessage } = delivery;
  const [status, setStatus] = useState("");

  const body = useRef<HTMLElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const draft = useRef<HTMLDivElement>(null);

  const { model, stale, menuOpen, setMenuOpen, modelButton, modelMorph, pickModel } = useChatModel({
    models,
    controlledModel,
    onModelChange,
    setStatus,
  });
  const { recording, heard, trace, startRecording, stopRecording } = useDictation({
    dictation,
    setMessage,
    setMenuOpen,
    setStatus,
    textarea,
  });
  const [apps, connect] = useToolAction(
    onConnectApps,
    loadMs,
    setStatus,
    t("connectingApps"),
    t("appsConnected"),
  );
  const [approval, requestApproval] = useToolAction(
    onRequestApproval,
    loadMs,
    setStatus,
    t("requestingApproval"),
    t("accessGranted"),
  );
  const lines = useMessageLines({ message, heard, textarea, draft });
  const canSend =
    !stale && !delivery.pending && !sendDisabled && (allowEmpty || message.trim().length > 0);
  const send = () => {
    if (!canSend) return;
    void delivery.deliver(() => onSend?.(message.trim(), { model: model?.id ?? "" }), {
      accepted() {
        setStatus(t("messageSent"));
        textarea.current?.focus();
      },
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing &&
      event.nativeEvent.keyCode !== 229
    ) {
      event.preventDefault();
      if (!event.repeat) send();
    }
  };

  const onBodyKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape" && recording) {
      event.preventDefault();
      stopRecording(false);
    }
  };

  const focusMessage = (event: PointerEvent<HTMLDivElement>) => {
    const target = getEventTarget(event.nativeEvent);
    if (target instanceof Element && target.closest("button, textarea, input")) return;
    event.preventDefault();
    textarea.current?.focus();
  };

  const fieldHeight = lines * 20;

  return (
    <div data-slot="chat-composer" className="@container relative box-border w-full max-w-[560px]">
      {delivery.failed && <p role="alert">{t("failure", "Message failed. Try again.")}</p>}
      <section
        ref={body}
        data-slot="chat-composer-body"
        className="relative rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-muted-foreground antialiased shadow-xs [-webkit-tap-highlight-color:transparent] forced-colors:border-[CanvasText]"
        data-apps={apps}
        data-approval={approval}
        data-recording={recording}
        aria-label={t("messageComposer")}
        onKeyDown={onBodyKeyDown}
      >
        <div
          data-slot="chat-composer-write"
          className="cursor-text px-2.5 pt-3.5 pb-2.5"
          onPointerDown={focusMessage}
        >
          <div className="relative px-1">
            <textarea
              ref={textarea}
              data-slot="chat-composer-input"
              style={{ height: fieldHeight }}
              className={cn(
                "m-0 block w-full resize-none overflow-y-auto border-0 bg-transparent p-0 text-start font-[inherit] text-[13px] leading-5 whitespace-pre-wrap [overflow-wrap:break-word] outline-none no-scrollbar transition-[height] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] placeholder:opacity-100 focus-visible:outline-none motion-reduce:transition-none",
                recording
                  ? "text-transparent caret-transparent placeholder:text-transparent"
                  : "text-foreground caret-ring placeholder:text-muted-foreground/60",
              )}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={placeholder ?? t("composePlaceholder")}
              aria-label={t("message")}
              spellCheck={false}
              readOnly={recording}
              dir="auto"
            />
            <div
              ref={draft}
              data-slot="chat-composer-draft"
              style={{ height: fieldHeight }}
              className={cn(
                "pointer-events-none absolute inset-x-1 top-0 m-0 block w-auto overflow-hidden border-0 p-0 text-start font-[inherit] text-[13px] leading-5 whitespace-pre-wrap [overflow-wrap:break-word] text-foreground",
                recording ? "visible" : "invisible",
              )}
              aria-hidden="true"
              dir="auto"
            >
              {message}
              {message && heard && !/\s$/.test(message) ? " " : ""}
              <span className="text-muted-foreground/60">{heard}</span>
            </div>
          </div>

          <div
            data-slot="chat-composer-tools"
            className="mt-3.5 flex items-center justify-between gap-2"
          >
            <div className="flex min-w-0 items-center gap-1">
              {tools !== undefined ? (
                tools
              ) : (
                <>
                  {" "}
                  <button
                    type="button"
                    data-slot="chat-composer-attach"
                    className={ICON_BTN_CLS}
                    aria-label={t("addAttachment")}
                    onClick={onAttach}
                  >
                    <PlusIcon />
                  </button>
                  <button
                    type="button"
                    data-slot="chat-composer-approval"
                    className={cn(
                      "relative inline-flex h-7 flex-none items-center gap-1.5 rounded-sm border-0 ps-2 pe-2.5 text-start text-[13px] font-medium whitespace-nowrap transition-[background-color,box-shadow,color] duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[400px]:w-7 @max-[400px]:justify-center @max-[400px]:p-0 [@media(pointer:coarse)]:h-[34px] forced-colors:border forced-colors:border-[ButtonText]",
                      approval === "done"
                        ? "cursor-default bg-destructive-soft/80 text-destructive ring-1 ring-inset ring-destructive/20"
                        : approval === "idle"
                          ? "cursor-pointer bg-transparent text-muted-foreground ring-1 ring-inset ring-border/70 hover:bg-muted hover:text-foreground"
                          : "cursor-default bg-transparent text-muted-foreground ring-1 ring-inset ring-border/70",
                    )}
                    onClick={requestApproval}
                    aria-busy={approval === "loading"}
                    aria-disabled={approval !== "idle"}
                  >
                    <span
                      className="relative size-4 flex-none text-muted-foreground"
                      aria-hidden="true"
                    >
                      <HandIcon
                        className={cn(
                          "absolute inset-0 block size-full origin-[50%_90%] transition-[opacity,transform] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                          approval === "done" && "scale-40 -rotate-14 opacity-0",
                          approval === "loading" &&
                            "motion-safe:animate-[pulse-soft_650ms_ease-in-out_2]",
                        )}
                      />
                      <ShieldIcon
                        className={cn(
                          "absolute inset-0 block size-full text-destructive transition-[opacity,transform] motion-reduce:transition-none",
                          approval === "done"
                            ? "scale-100 opacity-100 delay-[90ms] duration-[520ms] ease-[cubic-bezier(0.34,1.5,0.64,1)]"
                            : "scale-40 opacity-0 duration-200 ease-out",
                        )}
                      />
                    </span>
                    <span className="relative grid @max-[400px]:sr-only">
                      <span
                        className={cn(
                          SHIMMER_BASE_CLS,
                          "col-start-1 row-start-1 transition-[opacity,filter] duration-200 ease-out motion-reduce:transition-none",
                          approval === "done" && "opacity-0 blur-[6px] motion-reduce:blur-none",
                          approval === "loading"
                            ? "after:opacity-100 motion-safe:after:animate-[shimmer_650ms_linear_2_both]"
                            : "after:opacity-0",
                        )}
                        data-text="Request approval"
                        aria-hidden={approval === "done"}
                      >
                        Request approval
                      </span>
                      <span
                        className={cn(
                          "col-start-1 row-start-1 text-destructive transition-[opacity,filter] ease-out motion-reduce:transition-none",
                          approval === "done"
                            ? "opacity-100 blur-none delay-[90ms] duration-[320ms]"
                            : "opacity-0 blur-[6px] duration-200 motion-reduce:blur-none",
                        )}
                        aria-hidden={approval !== "done"}
                      >
                        Unrestricted access
                      </span>
                    </span>
                  </button>
                </>
              )}{" "}
            </div>

            <div data-slot="chat-composer-swap" className="grid min-w-0 justify-items-end">
              <div
                className={cn(
                  "col-start-1 row-start-1 flex max-w-full min-w-0 items-center gap-1 transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                  recording
                    ? "pointer-events-none -translate-y-1.5 opacity-0"
                    : "translate-y-0 opacity-100",
                )}
                inert={recording}
              >
                {model && (
                  <button
                    ref={modelButton}
                    type="button"
                    data-slot="chat-composer-model"
                    className="inline-flex h-7 min-w-0 max-w-full cursor-pointer items-center gap-1 overflow-clip rounded-sm border-0 bg-transparent ps-2 pe-1.5 text-start text-[13px] font-medium whitespace-nowrap text-muted-foreground transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-muted/60 hover:text-foreground aria-expanded:bg-muted/60 aria-expanded:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] forced-colors:border forced-colors:border-[ButtonText]"
                    aria-haspopup="listbox"
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen((open) => !open)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                        e.preventDefault();
                        setMenuOpen(true);
                      }
                    }}
                  >
                    <span
                      className={cn(
                        "inline-flex min-w-0 items-center gap-1.5",
                        modelMorph &&
                          "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-3 motion-safe:animation-duration-[460ms] motion-safe:ease-[cubic-bezier(0.25,1,0.5,1)] motion-safe:fill-mode-both",
                      )}
                      key={model.id}
                      data-morph={modelMorph || undefined}
                    >
                      {model.Logo && model.id !== "auto" && (
                        <span
                          className={cn(
                            "grid size-3.5 flex-none place-items-center text-foreground [&_svg]:block [&_svg]:size-full",
                            modelMorph &&
                              "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:-spin-in-12 motion-safe:animation-duration-[520ms] motion-safe:ease-[cubic-bezier(0.25,1,0.5,1)] motion-safe:fill-mode-both",
                          )}
                          aria-hidden="true"
                        >
                          <model.Logo />
                        </span>
                      )}
                      <span className="max-w-[160px] truncate" title={model.name} dir="auto">
                        {model.name}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "grid size-4 flex-none place-items-center text-muted-foreground [&_svg]:block [&_svg]:size-3.5 [&_svg]:transition-transform [&_svg]:duration-200 [&_svg]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:[&_svg]:transition-none",
                        menuOpen && "[&_svg]:rotate-180",
                      )}
                      aria-hidden="true"
                    >
                      <ChevronIcon />
                    </span>
                  </button>
                )}
                {tools === undefined && (
                  <button
                    type="button"
                    data-slot="chat-composer-mic"
                    className={ICON_BTN_CLS}
                    aria-label={t("voiceInput")}
                    onClick={startRecording}
                  >
                    <MicIcon />
                  </button>
                )}
                <button
                  type="button"
                  data-slot="chat-composer-send"
                  className={SEND_BTN_CLS}
                  aria-label={t("send")}
                  disabled={!canSend}
                  onClick={send}
                >
                  <ArrowUpIcon />
                </button>
              </div>

              <div
                data-slot="chat-composer-voice"
                className={cn(
                  "col-start-1 row-start-1 flex max-w-full min-w-0 items-center gap-1.5 transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                  recording
                    ? "pointer-events-auto translate-y-0 opacity-100"
                    : "pointer-events-none translate-y-1.5 opacity-0",
                )}
                inert={!recording}
              >
                <span className="me-1.5 flex h-5 items-center gap-[3px]" aria-hidden="true">
                  {trace.map((level, i) => (
                    <span
                      key={i}
                      style={{ height: Math.max(2, level * 16) }}
                      className="w-0.5 flex-none rounded-[1px] bg-info transition-[height] duration-100 ease-out motion-reduce:transition-none"
                    />
                  ))}
                </span>
                <button
                  type="button"
                  data-slot="chat-composer-voice-discard"
                  className="grid size-7 flex-none cursor-pointer place-items-center rounded-sm border border-border/80 bg-card p-0 text-foreground shadow-xs transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-muted/50 active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-[34px] [&_svg]:block [&_svg]:size-4 forced-colors:border-[ButtonText]"
                  aria-label={t("discardRecording")}
                  onClick={() => stopRecording(false)}
                >
                  <CancelIcon />
                </button>
                <button
                  type="button"
                  data-slot="chat-composer-voice-confirm"
                  className={SEND_BTN_CLS}
                  aria-label={t("useRecording")}
                  onClick={() => stopRecording(true)}
                >
                  <TickIcon />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div
          hidden={!tray}
          data-slot="chat-composer-foot"
          className="grid h-9 overflow-hidden border-t border-border/70 px-2 [&[hidden]]:hidden [@media(pointer:coarse)]:h-[42px]"
        >
          <button
            type="button"
            data-slot="chat-composer-connect"
            className={cn(
              "col-start-1 row-start-1 inline-flex h-[26px] cursor-pointer items-center gap-2 self-center justify-self-start rounded-sm border-0 bg-transparent ps-1.5 pe-2 text-start text-xs leading-4 whitespace-nowrap text-muted-foreground transition-[background-color,color,opacity,transform,filter] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-8",
              apps === "idle" && "hover:bg-muted/60 hover:text-foreground",
              apps === "done" &&
                "pointer-events-none -translate-y-2.5 opacity-0 blur-[3px] motion-reduce:translate-y-0 motion-reduce:blur-none",
            )}
            onClick={connect}
            inert={apps === "done"}
            aria-busy={apps === "loading"}
          >
            <span className="flex items-center gap-1" aria-hidden="true">
              <span
                className={cn(
                  "relative grid size-3.5 place-items-center [&_svg]:block [&_svg]:size-[13px]",
                  apps === "loading" && "motion-safe:animate-[pulse-soft_650ms_ease-in-out_2]",
                )}
              >
                <GmailLogo prefix="ccc-" />
              </span>
              <span
                style={apps === "loading" ? { animationDelay: "90ms" } : undefined}
                className={cn(
                  "relative grid size-3.5 place-items-center [&_svg]:block [&_svg]:size-[13px]",
                  apps === "loading" && "motion-safe:animate-[pulse-soft_650ms_ease-in-out_2]",
                )}
              >
                <SlackLogo />
              </span>
              <span
                style={apps === "loading" ? { animationDelay: "180ms" } : undefined}
                className={cn(
                  "relative grid size-3.5 place-items-center [&_svg]:block [&_svg]:size-[13px]",
                  apps === "loading" && "motion-safe:animate-[pulse-soft_650ms_ease-in-out_2]",
                )}
              >
                <ClickUpLogo prefix="ccc-" />
              </span>
            </span>
            <span
              className={cn(
                SHIMMER_BASE_CLS,
                apps === "loading"
                  ? "after:opacity-100 motion-safe:after:animate-[shimmer_650ms_linear_2_both]"
                  : "after:opacity-0",
              )}
              data-text="Connect apps"
            >
              Connect apps
            </span>
          </button>
          <button
            type="button"
            data-slot="chat-composer-project"
            className={cn(
              "col-start-1 row-start-1 inline-flex h-[26px] cursor-pointer items-center gap-2 self-center justify-self-start rounded-sm border-0 bg-transparent ps-1.5 pe-2 text-start text-xs leading-4 whitespace-nowrap text-muted-foreground transition-[background-color,color,opacity,transform,filter] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-8",
              apps === "done"
                ? "pointer-events-auto translate-y-0 opacity-100 blur-none delay-[120ms] hover:bg-muted/60 hover:text-foreground"
                : "pointer-events-none translate-y-2.5 opacity-0 blur-[3px] motion-reduce:translate-y-0 motion-reduce:blur-none",
            )}
            onClick={onSelectProject}
            inert={apps !== "done"}
            aria-hidden={apps !== "done"}
          >
            <span className="size-4 text-info [&_svg]:block [&_svg]:size-full" aria-hidden="true">
              <FolderIcon />
            </span>
            <span>Select a project</span>
            <span
              className="-ms-0.5 size-3 text-muted-foreground/50 [&_svg]:block [&_svg]:size-full [&:dir(rtl)]:-scale-x-100"
              aria-hidden="true"
            >
              <ChevronRightIcon />
            </span>
          </button>
        </div>

        {model && (
          <ModelMenu
            modelLabel={t("selectModel")}
            open={menuOpen}
            models={models}
            selected={model}
            anchor={modelButton}
            container={body}
            onPick={pickModel}
            onClose={(refocus) => {
              setMenuOpen(false);
              if (refocus) modelButton.current?.focus();
            }}
          />
        )}
      </section>
      <p className="sr-only" aria-live="polite">
        {status}
      </p>
    </div>
  );
}

function clippingFrame(from: HTMLElement) {
  for (let el = from.parentElement; el && el !== document.body; el = el.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(el);
    if (overflowX !== "visible" || overflowY !== "visible") return el.getBoundingClientRect();
  }
  return { top: 0, left: 0, right: window.innerWidth, bottom: window.innerHeight };
}

function ModelMenu({
  modelLabel,
  open,
  models,
  selected,
  anchor,
  container,
  onPick,
  onClose,
}: {
  modelLabel: string;
  open: boolean;
  models: ChatModel[];
  selected: ChatModel;
  anchor: RefObject<HTMLButtonElement | null>;
  container: RefObject<HTMLElement | null>;
  onPick: (model: ChatModel) => void;
  onClose: (refocus: boolean) => void;
}) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const [activeIndex, setActive] = useState(0);
  const active = Math.min(activeIndex, models.length - 1);
  const [place, setPlace] = useState({
    top: 0,
    left: 0,
    up: true,
    fromTop: 0,
    fromLeft: 0,
    fromRadius: 0,
  });
  const [fill, setFill] = useState({ y: 0, h: 0, glide: false });

  const [shown, setShown] = useState(false);
  const wasShown = useRef(false);

  const [visible, setVisible] = useState(false);
  const [placing, setPlacing] = useState(false);

  useLayoutEffect(() => {
    if (!open) {
      setVisible(false);
      return;
    }
    if (!anchor.current || !container.current || !panel.current) return;
    const button = anchor.current.getBoundingClientRect();
    const box = container.current.getBoundingClientRect();
    const frame = clippingFrame(container.current);
    const width = panel.current.offsetWidth;
    const height = panel.current.offsetHeight;
    const gap = 8;
    const inset = 8;

    const roomAbove = button.top - gap - (frame.top + inset);
    const roomBelow = frame.bottom - inset - (button.bottom + gap);
    const up = roomAbove >= height || roomAbove >= roomBelow;
    const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
    const top = clamp(
      up ? button.top - gap - height : button.bottom + gap,
      frame.top + inset,
      frame.bottom - inset - height,
    );
    const left = clamp(button.right - width, frame.left + inset, frame.right - inset - width);

    const fromLeft = clamp(button.left - left, 0, width - 1);
    const fromTop = up ? clamp(height - button.height, 0, height - 1) : 0;
    setPlace({
      top: top - box.top,
      left: left - box.left,
      up,
      fromTop,
      fromLeft,
      fromRadius: 6,
    });
    setActive(
      Math.max(
        0,
        models.findIndex((m) => m.id === selected.id),
      ),
    );
    setShown(false);
    setPlacing(true);
  }, [open]);

  useLayoutEffect(() => {
    if (!open || visible || !panel.current) return;
    void getComputedStyle(panel.current).clipPath;
    setPlacing(false);
    setVisible(true);
  }, [place]);

  useEffect(() => {
    if (visible) panel.current?.focus({ preventScroll: true });
  }, [visible]);

  useLayoutEffect(() => {
    const row = rows.current[active];
    if (row) setFill({ y: row.offsetTop, h: row.offsetHeight, glide: wasShown.current && shown });

    const list = panel.current;
    if (row && list && open) {
      if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop - 4;
      else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight + 4;
    }
    wasShown.current = shown;
  }, [active, open, shown]);

  useOutsidePointerDown([panel, anchor], () => onClose(false), open);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = models.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(last, active + 1),
      ArrowUp: Math.max(0, active - 1),
      Home: 0,
      End: last,
    };
    if (event.key in moves) {
      event.preventDefault();
      setActive(moves[event.key]);
      setShown(true);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (models[active]) onPick(models[active]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose(true);
    } else if (event.key === "Tab") {
      onClose(false);
    }
  };

  return (
    <div
      data-slot="chat-composer-menu"
      className={cn(
        "absolute z-20 w-[260px]",
        visible
          ? "pointer-events-auto visible [transition:visibility_0s_linear_0s]"
          : "pointer-events-none invisible [transition:visibility_0s_linear_300ms]",
      )}
      data-open={visible}
      data-placing={placing}
      data-up={place.up}
      style={
        {
          top: place.top,
          left: place.left,
          "--from-top": `${place.fromTop}px`,
          "--from-left": `${place.fromLeft}px`,
          "--from-bottom": place.up ? "0px" : `calc(100% - ${place.fromRadius * 2}px)`,
          "--from-radius": `${place.fromRadius}px`,
        } as CSSProperties
      }
      inert={!visible}
    >
      <div
        ref={panel}
        data-slot="chat-composer-menu-panel"
        className={cn(
          "relative flex max-h-[320px] flex-col overflow-y-auto overscroll-contain rounded-lg border border-border/70 bg-popover p-1 shadow-float outline-none [scrollbar-width:thin] focus-visible:outline-none motion-reduce:transition-none forced-colors:border-[CanvasText]",
          placing && "!transition-none",
          visible
            ? "[clip-path:inset(-40px_-40px_-40px_-40px_round_10px)] transition-[clip-path] duration-[380ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
            : "[clip-path:inset(var(--from-top)_0_var(--from-bottom)_var(--from-left)_round_var(--from-radius))] transition-[clip-path] duration-[260ms] ease-[cubic-bezier(0.4,0,0.2,1)]",
        )}
        role="listbox"
        tabIndex={-1}
        aria-label={modelLabel}
        aria-activedescendant={`${id}-${active}`}
        onKeyDown={onKeyDown}
        onPointerLeave={() => setShown(false)}
      >
        <span
          data-slot="chat-composer-menu-fill"
          className={cn(
            "pointer-events-none absolute top-0 inset-x-1 rounded-sm bg-muted motion-reduce:transition-none",
            fill.glide
              ? "transition-[transform,height,opacity] duration-[190ms] ease-[cubic-bezier(0.25,1,0.3,1)]"
              : "transition-opacity duration-150 ease-out",
          )}
          aria-hidden="true"
          data-glide={fill.glide}
          style={{ transform: `translateY(${fill.y}px)`, height: fill.h, opacity: shown ? 1 : 0 }}
        />
        {models.map((m, i) => {
          const isSelected = m.id === selected.id;
          return (
            <div
              key={m.id}
              ref={(el) => {
                rows.current[i] = el;
              }}
              id={`${id}-${i}`}
              data-slot="chat-composer-option"
              role="option"
              aria-selected={isSelected}
              className={cn(
                "relative flex cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1.5 motion-reduce:transition-none",
                visible
                  ? "translate-y-0 opacity-100 transition-[opacity,transform] duration-[320ms] delay-[70ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                  : cn(
                      "opacity-0 transition-opacity duration-120 ease-in",
                      place.up ? "translate-y-1" : "-translate-y-1",
                    ),
              )}
              onPointerEnter={() => {
                setActive(i);
                setShown(true);
              }}
              onClick={() => onPick(m)}
            >
              <span
                className="grid size-4 flex-none place-items-center text-foreground [&_svg]:block [&_svg]:size-full"
                aria-hidden="true"
              >
                {m.Logo && <m.Logo />}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span
                  className="text-start text-[13px] leading-5 font-medium text-foreground [overflow-wrap:anywhere]"
                  dir="auto"
                >
                  {m.name}
                </span>
                {m.description && (
                  <span
                    className="truncate text-start text-xs leading-4 text-muted-foreground"
                    title={m.description}
                    dir="auto"
                  >
                    {m.description}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  "size-4 flex-none text-info transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.34,1.5,0.64,1)] motion-reduce:transition-none [&_svg]:block [&_svg]:size-full",
                  isSelected ? "scale-100 opacity-100" : "scale-60 opacity-0",
                )}
                aria-hidden="true"
              >
                <TickIcon />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const PlusIcon = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M8 2.5c.28 0 .5.22.5.5v4.5H13a.5.5 0 0 1 0 1H8.5V13a.5.5 0 0 1-1 0V8.5H3a.5.5 0 0 1 0-1h4.5V3c0-.28.22-.5.5-.5Z" />
  </svg>
);

const HandIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 68.155 68.155" fill="none" className={className} aria-hidden="true">
    <path
      d="M52.5305 32.6557V24.8463C52.5305 22.1016 54.7555 19.8766 57.5001 19.8766C60.2448 19.8766 62.4698 22.1016 62.4698 24.8463V42.027C62.4698 53.3194 53.3154 62.4735 42.0233 62.4735H34.2388M22.7127 39.7552L15.94 31.8537C14.8314 30.5602 13.2129 29.8159 11.5094 29.8159H11.1235C8.11379 29.8159 5.67395 32.2558 5.67395 35.2655C5.67395 36.3412 5.99241 37.393 6.58919 38.2881L16.4118 53.0221C20.3482 58.9269 26.9753 62.4735 34.0719 62.4735"
      stroke="currentColor"
      strokeWidth="4.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M52.534 24.1378V16.3284C52.534 13.5837 50.3091 11.3588 47.5644 11.3588C44.8197 11.3588 42.5948 13.5837 42.5948 16.3284V29.8174"
      stroke="currentColor"
      strokeWidth="4.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M42.5958 29.8198V10.6513C42.5958 7.90661 40.3708 5.68163 37.6262 5.68163C34.8815 5.68163 32.6565 7.90661 32.6565 10.6513V28.4"
      stroke="currentColor"
      strokeWidth="4.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M32.6576 28.3975V16.3284C32.6576 13.5837 30.4326 11.3588 27.6879 11.3588C24.9433 11.3588 22.7183 13.5837 22.7183 16.3284V39.7567"
      stroke="currentColor"
      strokeWidth="4.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ShieldIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 66.543 66.543" fill="none" className={className} aria-hidden="true">
    <path
      d="M33.2482 22.1795V33.27"
      stroke="currentColor"
      strokeWidth="4.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M33.5966 43.67H33.2501M33.9432 43.67C33.9432 44.0529 33.633 44.3631 33.2501 44.3631C32.8672 44.3631 32.5569 44.0529 32.5569 43.67C32.5569 43.2871 32.8672 42.9768 33.2501 42.9768C33.633 42.9768 33.9432 43.2871 33.9432 43.67Z"
      stroke="currentColor"
      strokeWidth="4.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M58.202 31.0087V22.9595C58.202 18.4124 58.202 16.1389 57.0816 14.6555C55.9612 13.1722 53.4278 12.452 48.3612 11.0118C44.8995 10.0278 41.848 8.84228 39.41 7.76002C36.0859 6.28445 34.4237 5.54666 33.2484 5.54666C32.0728 5.54666 30.4109 6.28445 27.0868 7.76002C24.6487 8.84228 21.5973 10.0278 18.1357 11.0118C13.069 12.452 10.5356 13.1722 9.4152 14.6555C8.29475 16.1389 8.29475 18.4124 8.29475 22.9595V31.0087C8.29475 46.605 22.3319 55.9626 29.3498 59.6666C31.0331 60.5549 31.8748 60.9991 33.2484 60.9991C34.622 60.9991 35.4635 60.5549 37.1467 59.6666C44.1648 55.9626 58.202 46.605 58.202 31.0087Z"
      stroke="currentColor"
      strokeWidth="4.6"
      strokeLinecap="round"
    />
  </svg>
);

const FolderIcon = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M2 4.25C2 3.56 2.56 3 3.25 3h2.88c.33 0 .65.13.88.37L8.13 4.5h4.62c.69 0 1.25.56 1.25 1.25v.75H2V4.25Z" />
    <path
      d="M2 7.5h12v4.25c0 .69-.56 1.25-1.25 1.25h-9.5C2.56 13 2 12.44 2 11.75V7.5Z"
      opacity="0.72"
    />
  </svg>
);

const ChevronRightIcon = () => (
  <svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
    <path d="M8.14 5.73a.38.38 0 0 1 0 .54L5.4 9a.38.38 0 0 1-.53-.53L7.34 6 4.88 3.53a.38.38 0 0 1 .53-.53l2.73 2.73Z" />
  </svg>
);

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const SparklesIcon = () => (
  <svg viewBox="0 0 24 24" {...line} aria-hidden="true">
    <path d="M15 2L15.5387 4.39157C15.9957 6.42015 17.5798 8.00431 19.6084 8.46127L22 9L19.6084 9.53873C17.5798 9.99569 15.9957 11.5798 15.5387 13.6084L15 16L14.4613 13.6084C14.0043 11.5798 12.4202 9.99569 10.3916 9.53873L8 9L10.3916 8.46127C12.4201 8.00431 14.0043 6.42015 14.4613 4.39158L15 2Z" />
    <path d="M7 12L7.38481 13.7083C7.71121 15.1572 8.84275 16.2888 10.2917 16.6152L12 17L10.2917 17.3848C8.84275 17.7112 7.71121 18.8427 7.38481 20.2917L7 22L6.61519 20.2917C6.28879 18.8427 5.15725 17.7112 3.70827 17.3848L2 17L3.70827 16.6152C5.15725 16.2888 6.28879 15.1573 6.61519 13.7083L7 12Z" />
  </svg>
);

const TickIcon = () => (
  <svg viewBox="0 0 24 24" {...line} strokeWidth={2} aria-hidden="true">
    <path d="M5 14L8.5 17.5L19 6.5" />
  </svg>
);

const CancelIcon = () => (
  <svg viewBox="0 0 24 24" {...line} aria-hidden="true">
    <path d="M18 6L6.00081 17.9992M17.9992 18L6 6.00085" />
  </svg>
);

const ChatGPTLogo = () => (
  <svg viewBox="0 0 68.614 68.002" aria-hidden="true">
    <path
      fill="currentColor"
      d="M26.3166 24.7525V18.2923C26.3166 17.7482 26.5208 17.3401 26.9966 17.0684L39.9853 9.5882C41.7533 8.56821 43.8615 8.09244 46.0372 8.09244C54.1973 8.09244 59.3658 14.4167 59.3658 21.1486C59.3658 21.6245 59.3658 22.1686 59.2976 22.7127L45.8331 14.8243C45.0172 14.3486 44.2009 14.3486 43.385 14.8243L26.3166 24.7525ZM56.6454 49.9134V34.4766C56.6454 33.5244 56.2371 32.8444 55.4213 32.3685L38.3529 22.4403L43.9291 19.244C44.405 18.9723 44.8131 18.9723 45.289 19.244L58.2776 26.7242C62.018 28.9005 64.5338 33.5244 64.5338 38.0122C64.5338 43.1802 61.4739 47.9406 56.6454 49.9128V49.9134ZM22.3045 36.3131L16.7284 33.0492C16.2526 32.7775 16.0484 32.3692 16.0484 31.8251V16.8649C16.0484 9.58891 21.6245 4.08038 29.1729 4.08038C32.0293 4.08038 34.6809 5.03262 36.9255 6.7326L23.5292 14.485C22.7134 14.9608 22.3052 15.6408 22.3052 16.5932V36.3137L22.3045 36.3131ZM34.307 43.2491L26.3166 38.7611V29.2412L34.307 24.7532L42.2968 29.2412V38.7611L34.307 43.2491ZM39.4411 63.9219C36.5848 63.9219 33.9333 62.9697 31.6886 61.2699L45.0848 53.5173C45.9007 53.0415 46.3089 52.3615 46.3089 51.4091V31.6886L51.9533 34.9525C52.4291 35.2242 52.6333 35.6324 52.6333 36.1766V51.1369C52.6333 58.4128 46.9889 63.9214 39.4411 63.9214V63.9219ZM23.3245 48.7576L10.3358 41.2775C6.59541 39.1011 4.07967 34.4773 4.07967 29.9894C4.07967 24.7532 7.2078 20.0612 12.0356 18.0889V33.5933C12.0356 34.5455 12.4439 35.2255 13.2597 35.7014L30.2605 45.5613L24.6844 48.7576C24.2086 49.0293 23.8003 49.0293 23.3245 48.7576ZM22.5769 59.9099C14.8926 59.9099 9.24834 54.1297 9.24834 46.9895C9.24834 46.4454 9.31651 45.9013 9.38411 45.3572L22.7804 53.1097C23.5962 53.5856 24.4127 53.5856 25.2284 53.1097L42.2968 43.2498V49.71C42.2968 50.2541 42.0927 50.6622 41.6168 50.9339L28.6283 58.4141C26.8601 59.4341 24.752 59.9099 22.5762 59.9099H22.5769ZM39.4411 68.0017C47.6694 68.0017 54.5372 62.1538 56.1019 54.4013C63.718 52.4291 68.6141 45.2889 68.6141 38.0129C68.6141 33.2526 66.5743 28.6288 62.9021 25.2966C63.2421 23.8685 63.4462 22.4403 63.4462 21.0129C63.4462 11.2887 55.5578 4.01207 46.4454 4.01207C44.6098 4.01207 42.8416 4.28375 41.0735 4.89614C38.0129 1.90392 33.7968 0 29.1729 0C20.9447 0 14.0769 5.84782 12.5122 13.6003C4.89614 15.5725 0 22.7127 0 29.9887C0 34.749 2.03983 39.3728 5.71204 42.705C5.37205 44.1331 5.16797 45.5613 5.16797 46.9889C5.16797 56.713 13.0563 63.9895 22.1686 63.9895C24.0044 63.9895 25.7725 63.7179 27.5407 63.1055C30.6005 66.0977 34.8166 68.0017 39.4411 68.0017Z"
    />
  </svg>
);

function useMessageLines({
  message,
  heard,
  textarea,
  draft,
}: {
  message: string;
  heard: string;
  textarea: React.RefObject<HTMLTextAreaElement | null>;
  draft: React.RefObject<HTMLDivElement | null>;
}) {
  const [lines, setLines] = useState(1);
  useLayoutEffect(() => {
    const el = textarea.current;
    if (!el) return;
    const prev = el.style.height;
    el.style.height = "0px";

    const content = Math.max(el.scrollHeight, heard ? (draft.current?.scrollHeight ?? 0) : 0);
    el.style.height = prev;
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 1;
    setLines(Math.min(MAX_LINES, Math.max(1, Math.round(content / lineHeight))));
  }, [message, heard]);
  return lines;
}

function useDictation({
  dictation,
  setMessage,
  setMenuOpen,
  setStatus,
  textarea,
}: {
  dictation: string;
  setMessage: ReturnType<typeof useComposerDelivery>["edit"];
  setMenuOpen: (open: boolean) => void;
  setStatus: (status: string) => void;
  textarea: RefObject<HTMLTextAreaElement | null>;
}) {
  const t = useComposerMessages();
  const [recording, setRecording] = useState(false);
  const [heard, setHeard] = useState("");
  const [trace, setTrace] = useState(silentTrace);
  useEffect(() => {
    if (!recording) return;
    const words = dictation.split(/\s+/).filter(Boolean);
    let count = 0;
    const speak = window.setInterval(() => {
      count = Math.min(words.length, count + 1);
      setHeard(words.slice(0, count).join(" "));
    }, 320);
    const listen = window.setInterval(() => {
      const talking = count < words.length;
      const level = talking && Math.random() > 0.3 ? 0.3 + Math.random() * 0.7 : 0;
      setTrace((t) => [...t.slice(1), level]);
    }, 120);
    return () => {
      clearInterval(speak);
      clearInterval(listen);
    };
  }, [recording, dictation]);

  const startRecording = () => {
    setMenuOpen(false);
    setHeard("");
    setTrace(silentTrace());
    setRecording(true);
    setStatus(t("recording"));
  };

  const stopRecording = (keep: boolean) => {
    setRecording(false);
    if (keep && heard) {
      setMessage((current) => (current.trim() ? `${current.trimEnd()} ${heard}` : heard));
      setStatus(t("recordingAdded"));
    } else {
      setStatus(t("recordingDiscarded"));
    }
    setHeard("");
    textarea.current?.focus();
  };
  return { recording, heard, trace, startRecording, stopRecording };
}
function useChatModel({
  models,
  controlledModel,
  onModelChange,
  setStatus,
}: {
  models: ChatModel[];
  controlledModel?: string;
  onModelChange?: ChatComposerProps["onModelChange"];
  setStatus: (status: string) => void;
}) {
  const t = useComposerMessages();
  const [modelId, setModelId] = useState(models[0]?.id);
  const match = models.find((item) => item.id === (controlledModel ?? modelId));
  const stale = controlledModel !== undefined && !match;
  const model =
    match ??
    (stale ? ({ id: "", name: t("modelReselect"), description: "" } as ChatModel) : models[0]);
  const [menuOpen, setMenuOpen] = useState(false);
  const modelButton = useRef<HTMLButtonElement>(null);

  const modelWidth = useRef(0);
  const [modelMorph, setModelMorph] = useState(false);
  const pickModel = (next: ChatModel) => {
    if (next.id !== model?.id) setModelMorph(true);
    if (controlledModel === undefined) setModelId(next.id);
    setMenuOpen(false);
    setStatus(t("modelSelected").replace("{name}", () => next.name));
    onModelChange?.(next);
    modelButton.current?.focus();
  };

  useLayoutEffect(() => {
    const el = modelButton.current;
    if (!el) return;
    const width = el.getBoundingClientRect().width;
    const from = modelWidth.current;
    modelWidth.current = width;
    if (!modelMorph || !from || Math.abs(from - width) < 0.5) return;
    if (prefersReducedMotion()) return;
    el.animate([{ width: `${from}px` }, { width: `${width}px` }], {
      duration: 460,
      easing: "cubic-bezier(0.25, 1, 0.5, 1)",
    });
  }, [model?.id]);

  return { model, stale, menuOpen, setMenuOpen, modelButton, modelMorph, pickModel };
}

function useToolAction(
  work: (() => unknown) | undefined,
  loadMs: number,
  setStatus: (status: string) => void,
  loading: string,
  done: string,
) {
  const t = useComposerMessages();
  const [step, setStep] = useState<Step>("idle");
  const schedule = useSchedule();
  async function run() {
    if (step !== "idle") return;
    setStep("loading");
    setStatus(loading);
    try {
      await work?.();
    } catch {
      setStep("idle");
      setStatus(t("failure"));
      return;
    }
    schedule.delay(() => {
      setStep("done");
      setStatus(done);
    }, loadMs);
  }
  return [step, run] as const;
}
