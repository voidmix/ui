"use client";

import { useEffect, useRef, useState } from "react";
import HelpCircleIcon from "@hugeicons/core-free-icons/HelpCircleIcon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import SidebarLeftIcon from "@hugeicons/core-free-icons/SidebarLeftIcon";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import { AgentMark, Icon, Monogram } from "./onboarding";

const navGroups = [
  [56, 48],
  [40, 56],
  [60, 52],
  [36, 44],
  [64, 50, 40],
  [52, 44],
  [60, 36, 48],
];

const bars = [
  0.32, 0.4, 0.36, 0.48, 0.44, 0.56, 0.5, 0.42, 0.6, 0.66, 0.58, 0.7, 0.64, 0.52, 0.6, 0.72, 0.78,
  0.7, 0.62, 0.74, 0.82, 0.76, 0.68, 0.8, 0.86, 0.78, 0.9, 0.84,
];

export type PreviewFocus = "top" | "agent" | "table" | "chat";

export type Tone = "friendly" | "neutral" | "formal";

export type ReplyLength = "short" | "balanced" | "detailed";

const greeting = (who: string, tone: Tone) =>
  ({
    friendly: `Hey! I'm ${who} – what can I help you with today?`,
    neutral: `Hi, I'm ${who} – ask me anything about our products, plans or your account.`,
    formal: `Good day. I am ${who}. How may I assist you?`,
  })[tone];
const sampleReply: Record<Tone, Record<ReplyLength, string>> = {
  friendly: {
    short: "Sure thing – any time!",
    balanced: "Sure thing! You can switch any time – we'll prorate the difference for you.",
    detailed:
      "Sure thing! You can switch any time under Settings → Plan. We'll prorate the difference, so you only pay for the days you spent on each plan.",
  },
  neutral: {
    short: "Yes, at any time.",
    balanced: "Yes. You can change your plan at any time; the difference is prorated.",
    detailed:
      "Yes. You can change your plan at any time under Settings → Plan. The difference is prorated, so you pay only for the days on each plan.",
  },
  formal: {
    short: "Certainly, at any time.",
    balanced:
      "Certainly. Your plan may be changed at any time, and the difference will be prorated accordingly.",
    detailed:
      "Certainly. Your plan may be changed at any time under Settings → Plan. The difference will be prorated, so that you are charged only for the days on each plan.",
  },
};

const tabLabels = ["Overview", "Conversations", "Knowledge", "Settings"];

let lastPan: number | null = null;

export function Preview({
  brand,
  aliases = [],
  domains = [],
  pending,
  tone = "neutral",
  length = "balanced",
  agentName,
  handoverTo,
  live,
  focus = "top",
}: {
  brand: string;

  aliases?: string[];

  domains?: string[];

  pending?: string;

  tone?: Tone;

  length?: ReplyLength;

  agentName?: string;

  handoverTo?: string;

  live?: boolean;

  focus?: PreviewFocus;
}) {
  const win = useRef<HTMLDivElement>(null);

  const [writing, setWriting] = useState(false);
  useEffect(() => {
    setWriting(true);
    const t = window.setTimeout(() => setWriting(false), 900);
    return () => window.clearTimeout(t);
  }, [tone, length]);

  const pan = useRef<number | null>(null);
  const name = agentName?.trim() || `${brand} Assistant`;
  const rows = [
    ...domains.map((d) => ({ d, faint: false })),
    ...(pending && !domains.includes(pending) ? [{ d: pending, faint: true }] : []),
  ];

  useLayoutEffect(() => {
    const el = win.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const target = el.querySelector<HTMLElement>(`[data-focus="${focus}"]`);
    let top = 0;
    for (
      let n: HTMLElement | null = target;
      n && n !== el;
      n = n.offsetParent as HTMLElement | null
    )
      top += n.offsetTop;

    const room = Math.max(0, el.offsetHeight - (box.clientHeight - 24));
    const y = focus === "top" || !target ? 0 : Math.max(0, Math.min(top - 96, room));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const from = pan.current ?? lastPan ?? 0;

    const settle = () => {
      pan.current = y;
      lastPan = y;
    };
    el.style.transition = "none";
    el.style.transform = `translateY(${-(reduce ? y : from)}px)`;
    if (reduce || from === y) return settle();
    const t = window.setTimeout(
      () => {
        el.style.transition = "";
        el.style.transform = `translateY(${-y}px)`;
        settle();
      },
      from === 0 && y > 0 ? 700 : 120,
    );
    return () => window.clearTimeout(t);
  }, [focus]);

  return (
    <div ref={win} className="ui-obw-win" data-live={live || undefined}>
      <aside className="ui-obw-side">
        <div className="ui-obw-ws" data-on={brand ? "" : undefined} key={brand || "empty"}>
          {brand ? (
            <Monogram name={brand} size={16} />
          ) : (
            <span
              className="ui-obw-sk ui-obw-sk--sq"
              style={{ width: 16, height: 16, borderRadius: 4 }}
            />
          )}
          {brand ? (
            <span className="ui-obw-ws__name">{brand}</span>
          ) : (
            <span className="ui-obw-sk" style={{ width: 64 }} />
          )}
          <span className="ui-obw-ws__dot" />
        </div>
        {navGroups.map((g, gi) => (
          <div key={gi} className="ui-obw-nav">
            <span className="ui-obw-sk" style={{ width: 30, height: 6 }} />
            {g.map((w, i) => (
              <span key={i} className="ui-obw-nav__row">
                <span className="ui-obw-sk ui-obw-sk--sq" />
                <span className="ui-obw-sk" style={{ width: w + 20 }} />
              </span>
            ))}
          </div>
        ))}
      </aside>
      <section className="ui-obw-body">
        <div className="ui-obw-bar">
          <Icon icon={SidebarLeftIcon} size={14} />
          {brand ? (
            <span className="ui-obw-text ui-obw-bar__title">Overview</span>
          ) : (
            <span className="ui-obw-sk" style={{ width: 88 }} />
          )}
          <span className="ui-obw-bar__tools">
            <span className="ui-obw-tool">
              <Icon icon={Message01Icon} size={14} />
            </span>
            <span className="ui-obw-tool">
              <Icon icon={HelpCircleIcon} size={14} />
            </span>
          </span>
        </div>
        <div className="ui-obw-tabs">
          {[96, 72, 112, 88].map((w, i) => (
            <span key={i} className="ui-obw-tab" data-on={live && i === 0 ? "" : undefined}>
              <span className="ui-obw-sk ui-obw-sk--sq" />
              {live ? (
                <span className="ui-obw-text ui-obw-tab__label">{tabLabels[i]}</span>
              ) : (
                <span className="ui-obw-sk" style={{ width: w }} />
              )}
            </span>
          ))}
        </div>
        <div className="ui-obw-content">
          <div className="ui-obw-kpis" data-focus="top">
            {[64, 52, 72].map((w, i) => {
              const kpi = live
                ? [
                    [
                      "Knowledge",
                      `${domains.length} ${domains.length === 1 ? "source" : "sources"}`,
                    ],
                    ["Conversations", "0"],
                    ["Status", "Live"],
                  ][i]
                : null;
              return (
                <div key={i} className="ui-obw-card ui-obw-kpi">
                  {kpi ? (
                    <span className="ui-obw-kpi__label" style={{ animationDelay: `${i * 90}ms` }}>
                      {kpi[0]}
                    </span>
                  ) : (
                    <span className="ui-obw-sk" style={{ width: w }} />
                  )}
                  {kpi ? (
                    <span
                      className="ui-obw-kpi__value"
                      style={{ animationDelay: `${120 + i * 90}ms` }}
                    >
                      {i === 2 && <i className="ui-obw-live-dot" />}
                      {kpi[1]}
                    </span>
                  ) : (
                    <span
                      className="ui-obw-sk"
                      style={{ width: 44, height: 16, borderRadius: 5 }}
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="ui-obw-section" data-focus="agent">
            <div className="ui-obw-head">
              {brand ? (
                <span className="ui-obw-text ui-obw-head__title">Your assistant</span>
              ) : (
                <span className="ui-obw-sk" style={{ width: 68, height: 12 }} />
              )}
              <span className="ui-obw-sk" style={{ width: 248 }} />
            </div>
            <div className="ui-obw-card ui-obw-agent">
              <div className="ui-obw-agent__who">
                <AgentMark id={brand || "assistant"} />
                {brand ? (
                  <span className="ui-obw-text">{name}</span>
                ) : (
                  <span className="ui-obw-sk" style={{ width: 120 }} />
                )}
                {live ? (
                  <span className="ui-obw-tag ui-obw-tag--green" key="live">
                    <i className="ui-obw-tag__dot" />
                    Live
                  </span>
                ) : (
                  <span className="ui-obw-tag" key="draft">
                    Draft
                  </span>
                )}
              </div>
              <div className="ui-obw-bubble">
                {brand ? (
                  <span className="ui-obw-say" key={tone}>
                    {greeting(
                      agentName?.trim() ? agentName.trim() : `the ${brand} assistant`,
                      tone,
                    )}
                  </span>
                ) : (
                  <>
                    <span className="ui-obw-sk" style={{ width: "80%" }} />
                    <span className="ui-obw-sk" style={{ width: "52%" }} />
                  </>
                )}
              </div>
              <div className="ui-obw-agent__aka">
                {aliases.length ? (
                  <>
                    <span className="ui-obw-agent__label">Also answers to</span>
                    {aliases.slice(0, 3).map((a) => (
                      <span key={a} className="ui-obw-tag ui-obw-tag--blue" title={a}>
                        {a}
                      </span>
                    ))}
                    {aliases.length > 3 && (
                      <span className="ui-obw-tag">+{aliases.length - 3}</span>
                    )}
                  </>
                ) : (
                  <>
                    <span className="ui-obw-sk" style={{ width: 88 }} />
                    <span
                      className="ui-obw-sk"
                      style={{ width: 56, height: 16, borderRadius: 5 }}
                    />
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="ui-obw-section">
            <div className="ui-obw-head">
              {brand ? (
                <span className="ui-obw-text ui-obw-head__title">Conversations</span>
              ) : (
                <span className="ui-obw-sk" style={{ width: 68, height: 12 }} />
              )}
              <span className="ui-obw-sk" style={{ width: 248 }} />
            </div>
            <div className="ui-obw-card ui-obw-chart">
              <span className="ui-obw-chart__label">
                <span className="ui-obw-sk ui-obw-sk--sq" />
                <span className="ui-obw-sk" style={{ width: 88 }} />
              </span>
              <div className="ui-obw-chart__plot">
                <span className="ui-obw-chart__axis">
                  {Array.from({ length: 5 }, (_, i) => (
                    <span key={i} className="ui-obw-sk" style={{ width: 26 }} />
                  ))}
                </span>
                <div className="ui-obw-bars">
                  {bars.map((h, i) => (
                    <i
                      key={i}
                      style={{ height: `${h * 100}%`, animationDelay: `${300 + i * 24}ms` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="ui-obw-section" data-focus="table">
            <div className="ui-obw-head">
              {rows.length ? (
                <span className="ui-obw-text ui-obw-head__title">Knowledge</span>
              ) : (
                <span className="ui-obw-sk" style={{ width: 68, height: 12 }} />
              )}
              <span className="ui-obw-sk" style={{ width: 248 }} />
            </div>
            <div className="ui-obw-card ui-obw-table">
              <div className="ui-obw-tr" data-head>
                <span className="ui-obw-td ui-obw-td--dot">
                  <span className="ui-obw-sk" style={{ width: 12, height: 8 }} />
                </span>
                <span className="ui-obw-td">
                  <span className="ui-obw-sk" style={{ width: 56 }} />
                </span>
                <span className="ui-obw-td">
                  <span className="ui-obw-sk" style={{ width: 40 }} />
                </span>
                <span className="ui-obw-td">
                  <span className="ui-obw-sk" style={{ width: 72 }} />
                </span>
              </div>
              {Array.from({ length: Math.max(6, rows.length) }, (_, r) => {
                const row = rows[r];
                return (
                  <div
                    key={row ? (row.faint ? "pending" : row.d) : `sk${r}`}
                    className="ui-obw-tr"
                    data-filled={row ? "" : undefined}
                    data-faint={row?.faint || undefined}
                  >
                    <span className="ui-obw-td ui-obw-td--dot">
                      <span className="ui-obw-sk" style={{ width: 12, height: 8 }} />
                    </span>
                    <span className="ui-obw-td">
                      {row ? (
                        <>
                          <Monogram name={r === 0 && brand ? brand : row.d} />
                          <span className="ui-obw-text">{row.d}</span>
                        </>
                      ) : (
                        <>
                          <span className="ui-obw-sk ui-obw-sk--sq" />
                          <span className="ui-obw-sk" style={{ width: 104 }} />
                        </>
                      )}
                    </span>
                    <span className="ui-obw-td">
                      {row ? (
                        row.faint ? (
                          <span className="ui-obw-tag">Queued</span>
                        ) : (
                          <span className="ui-obw-tag ui-obw-tag--blue">
                            <i className="ui-obw-tag__dot" />
                            Learning
                          </span>
                        )
                      ) : (
                        <>
                          <span className="ui-obw-sk ui-obw-sk--sq" />
                          <span className="ui-obw-sk" style={{ width: 52 }} />
                        </>
                      )}
                    </span>
                    <span className="ui-obw-td">
                      <span className="ui-obw-sk ui-obw-sk--sq" />
                      <span className="ui-obw-sk" style={{ width: 104 }} />
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="ui-obw-section" data-focus="chat">
            <div className="ui-obw-head">
              {brand ? (
                <span className="ui-obw-text ui-obw-head__title">Test chat</span>
              ) : (
                <span className="ui-obw-sk" style={{ width: 68, height: 12 }} />
              )}
              <span className="ui-obw-sk" style={{ width: 248 }} />
            </div>
            <div className="ui-obw-card ui-obw-chat">
              <div className="ui-obw-chat__msg">
                <AgentMark full />
                <span className="ui-obw-bubble ui-obw-bubble--q">
                  Can I change my plan mid-month?
                </span>
              </div>
              <div className="ui-obw-chat__msg">
                <AgentMark id={brand || "assistant"} busy={writing} />
                <span className="ui-obw-chat__reply">
                  <span className="ui-obw-chat__name">{name}</span>
                  <span className="ui-obw-bubble">
                    <span className="ui-obw-say" key={tone + length}>
                      {sampleReply[tone][length]}
                    </span>
                  </span>
                </span>
              </div>
              <div className="ui-obw-chat__hand">
                {handoverTo ? (
                  <span className="ui-obw-say" key={handoverTo}>
                    Not sure? It hands over to{" "}
                    <span className="ui-obw-tag ui-obw-tag--blue">{handoverTo}</span>
                  </span>
                ) : (
                  <span className="ui-obw-say" key="none">
                    It answers everything itself
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="ui-obw-pair">
            {[0, 1].map((i) => (
              <div key={i} className="ui-obw-card ui-obw-kpi" style={{ height: 180 }}>
                <span className="ui-obw-sk" style={{ width: 88 }} />
                <span className="ui-obw-sk" style={{ width: 160 }} />
              </div>
            ))}
          </div>
          <div className="ui-obw-section">
            <div className="ui-obw-head">
              <span className="ui-obw-sk" style={{ width: 68, height: 12 }} />
              <span className="ui-obw-sk" style={{ width: 200 }} />
            </div>
            <div className="ui-obw-card ui-obw-table">
              {Array.from({ length: 6 }, (_, r) => (
                <div key={r} className="ui-obw-tr">
                  <span className="ui-obw-td ui-obw-td--dot">
                    <span className="ui-obw-sk" style={{ width: 12, height: 8 }} />
                  </span>
                  <span className="ui-obw-td">
                    <span className="ui-obw-sk ui-obw-sk--sq" />
                    <span className="ui-obw-sk" style={{ width: 120 }} />
                  </span>
                  <span className="ui-obw-td">
                    <span className="ui-obw-sk" style={{ width: 48 }} />
                  </span>
                  <span className="ui-obw-td">
                    <span className="ui-obw-sk" style={{ width: 88 }} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
