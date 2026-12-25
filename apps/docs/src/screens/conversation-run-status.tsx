"use client";

import "./conversation-run-status.css";
import { useEffect, useId, useRef, useState } from "react";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import File01Icon from "@hugeicons/core-free-icons/File01Icon";
import PackageIcon from "@hugeicons/core-free-icons/PackageIcon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { Badge } from "@voidmix/ui/components/badge";
import { Button } from "@voidmix/ui/components/button";
import { ChatComposer } from "@voidmix/ui/components/chat-composer";
import {
  WorkspaceShellScreen,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  type WorkspaceShellScreenProps,
} from "./workspace-shell";

const incident = {
  id: "DSP-184",
  title: "Recover delayed dispatches",
  request:
    "The north depot lost its 06:40 pickup. Find the orders we can still move today and draft the handover for dispatch.",
  steps: [
    {
      label: "Reconcile orders",
      detail: "12 parcels were still at the depot at 07:05.",
    },
    {
      label: "Check replacement capacity",
      detail: "The 11:20 van has eight slots. Four orders need a second pickup.",
    },
  ],
  evidence: [
    {
      name: "Depot scan · 07:05",
      text: "12 parcels present · 8 ambient · 4 refrigerated. Last scan: North depot staging area.",
    },
    {
      name: "Dispatch roster · 09:20",
      text: "Van N-18 · 11:20 departure · 8 ambient slots. Reefer R-04 · 14:10 departure · 4 slots reserved.",
    },
  ],
  handover:
    "Load the eight ambient parcels onto N-18 at 11:20. Keep the four refrigerated parcels in the cold room for R-04 at 14:10. Notify the depot lead if either pickup slips more than 15 minutes.",
};

const nav = [{ label: "New chat", icon: CheckListIcon }];
const chats = [{ id: incident.id, title: incident.title, folder: "Dispatch" }];
const projects = ["Dispatch"];

type Review = "pending" | "approved" | "changes";
type Exchange = { id: number; request: string; ready: boolean };

export type ConversationRunStatusScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "workspace" | "user" | "className"
> & {
  loading?: boolean;
  empty?: boolean;
};

function Evidence({ title, text }: { title: string; text: string }) {
  return (
    <details className="ui-prg-evidence">
      <summary>
        <Icon icon={File01Icon} size={16} />
        <span>{title}</span>
        <Icon icon={ArrowDown01Icon} size={14} />
      </summary>
      <p>{text}</p>
    </details>
  );
}

function ConversationSkeleton() {
  return (
    <Loading label="Loading the conversation" className="ui-prg-loading">
      <Skeleton width="70%" height={44} radius={10} />
      <Skeleton width="46%" height={13} />
      <Skeleton width="100%" height={122} radius={10} />
    </Loading>
  );
}

export function ConversationRunStatusScreen({
  loading = false,
  empty: emptyProp = false,
  workspace = "Switchyard",
  onNavigate,
  ...props
}: ConversationRunStatusScreenProps) {
  const empty = emptyProp && !loading;
  const [review, setReview] = useState<Review>("pending");
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const updateTimer = useRef<number | undefined>(undefined);
  const nextExchange = useRef(0);
  const latest = useRef<HTMLLIElement>(null);
  const titleId = useId();
  const handoverId = useId();
  const busy = exchanges.at(-1)?.ready === false;
  const notes = exchanges.filter((exchange) => exchange.ready);

  useEffect(() => () => window.clearTimeout(updateTimer.current), []);

  useEffect(() => {
    if (exchanges.length) latest.current?.scrollIntoView({ block: "nearest" });
  }, [exchanges]);

  function send(text: string) {
    const request = text.trim();
    if (!request || loading || empty || updateTimer.current !== undefined) return false;
    const id = ++nextExchange.current;
    setExchanges((current) => [...current, { id, request, ready: false }]);
    setReview("pending");
    updateTimer.current = window.setTimeout(() => {
      setExchanges((current) =>
        current.map((exchange) => (exchange.id === id ? { ...exchange, ready: true } : exchange)),
      );
      updateTimer.current = undefined;
    }, 700);
  }

  return (
    <WorkspaceShellScreen
      {...props}
      active={empty ? undefined : incident.title}
      chats={empty || loading ? [] : chats}
      chatsLoading={loading}
      header={false}
      nav={nav}
      onNavigate={onNavigate}
      projects={projects}
      sideCards={false}
      setup={[]}
      workspace={workspace}
      workspaceMeta="Dispatch desk"
    >
      <section className="ui-prg" aria-labelledby={titleId}>
        <header className="ui-prg-header">
          <div className="ui-prg-inner">
            {!empty && !loading && (
              <span className="ui-prg-case">
                <Icon icon={PackageIcon} size={16} />
                {incident.id}
              </span>
            )}
            <h1 id={titleId}>{empty || loading ? "Dispatch conversation" : incident.title}</h1>
            {!empty && !loading && (
              <Badge
                tone={review === "approved" ? "success" : "warning"}
                role="status"
                className="ui-prg-status"
              >
                {review === "approved"
                  ? "Handover approved"
                  : review === "changes"
                    ? "Changes requested"
                    : "Awaiting review"}
              </Badge>
            )}
          </div>
        </header>

        <div className="ui-prg-scroll">
          <div className="ui-prg-inner ui-prg-thread">
            {loading ? (
              <ConversationSkeleton />
            ) : empty ? (
              <EmptyState
                bare
                title="No active dispatch thread"
                text="Open a conversation to review orders, collect evidence, and prepare a handover."
                action={
                  onNavigate && (
                    <Button variant="secondary" size="sm" onClick={() => onNavigate?.("New chat")}>
                      Start a chat
                    </Button>
                  )
                }
              />
            ) : (
              <ol className="ui-prg-messages" aria-label="Conversation">
                <li className="ui-prg-message ui-prg-message--operator">
                  <span className="ui-prg-author">Dispatch operator · 09:12</span>
                  <p>{incident.request}</p>
                </li>
                <li className="ui-prg-message">
                  <span className="ui-prg-author">Dispatch assistant · 09:21</span>
                  <p>
                    All 12 parcels can still move today. I split the load by handling requirement
                    and held the handover for review.
                  </p>

                  <ol className="ui-prg-steps" aria-label="Run progress">
                    {incident.steps.map((step) => (
                      <li key={step.label}>
                        <Icon icon={Tick02Icon} size={17} />
                        <div>
                          <strong>{step.label}</strong>
                          <p>{step.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ol>

                  <div className="ui-prg-evidence-list" aria-label="Evidence">
                    {incident.evidence.map((item) => (
                      <Evidence key={item.name} title={item.name} text={item.text} />
                    ))}
                  </div>

                  <section className="ui-prg-output" aria-labelledby={handoverId}>
                    <h2 id={handoverId}>Dispatch handover</h2>
                    <p>{incident.handover}</p>
                    {notes.length > 0 && (
                      <ul className="ui-prg-notes" aria-label="Handover notes">
                        {notes.map((note) => (
                          <li key={note.id} dir="auto">
                            {note.request}
                          </li>
                        ))}
                      </ul>
                    )}
                    {review === "pending" ? (
                      <div className="ui-prg-actions">
                        <Button size="sm" disabled={busy} onClick={() => setReview("approved")}>
                          Approve handover
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busy}
                          onClick={() => setReview("changes")}
                        >
                          Request changes
                        </Button>
                      </div>
                    ) : (
                      <p className="ui-prg-author" role="status">
                        {review === "approved"
                          ? "Approved in this conversation."
                          : "Add your changes in a reply to update the review."}
                      </p>
                    )}
                  </section>
                </li>
                {exchanges.map((exchange, index) => (
                  <li
                    ref={index === exchanges.length - 1 ? latest : undefined}
                    key={exchange.id}
                    className="ui-prg-exchange"
                  >
                    <div className="ui-prg-message ui-prg-message--operator">
                      <span className="ui-prg-author">Dispatch operator</span>
                      <p dir="auto">{exchange.request}</p>
                    </div>
                    <div className="ui-prg-message">
                      <span className="ui-prg-author">Dispatch assistant</span>
                      <p role="status">
                        {exchange.ready
                          ? "I checked your note against the roster. Both pickup windows are still available. Your note is recorded with the handover."
                          : "Checking the dispatch roster…"}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {!empty && !loading && (
          <footer className="ui-prg-footer">
            <div className="ui-prg-inner">
              <ChatComposer
                placeholder="Ask about the dispatch or add a handover note…"
                tray={false}
                sendDisabled={busy}
                onSend={send}
              />
            </div>
          </footer>
        )}
      </section>
    </WorkspaceShellScreen>
  );
}
