import { OverlayContainer } from "@voidmix/ui/ui/overlay-container";
import { DataGrid, useDataTable } from "@voidmix/ui/integrations/tanstack-table";
import { TokenFlow } from "@voidmix/ui/components/token-flow";
import { MemoryGraph } from "@voidmix/ui/components/memory-graph";
import { AgentQueue } from "@voidmix/ui/components/agent-queue";
import { ReviewCenter } from "@voidmix/ui/components/review-center";
import { ToolCallNetwork } from "@voidmix/ui/components/tool-call-network";
import { Composer as ConversationComposer } from "@voidmix/ui/agent/conversation";
import { RunArtifactBrowser } from "@voidmix/ui/components/run-artifact-browser";
import { ThinkingIndicator, AgentComposer } from "@voidmix/ui/agent/workspace";
import { VoidmixProvider } from "@voidmix/ui/ui/voidmix-provider";
import { HeroSection } from "@voidmix/ui/blocks/hero-section";
import { QuickChat } from "@voidmix/ui/components/quick-chat";
import { DecisionQueue } from "@voidmix/ui/components/decision-queue";
import {
  RevenueConversationPanel,
  type ChatTurn,
} from "@voidmix/ui/blocks/revenue-conversation-panel";
import { ApiKeyManager } from "@voidmix/ui/blocks/api-key-manager";
import { ApprovalCard } from "@voidmix/ui/components/approval-card";
import { Dropzone } from "@voidmix/ui/components/dropzone";
import { useOutsidePointerDown } from "@voidmix/ui/hooks";
import { useRef, useState } from "react";
import { useControllableState } from "@voidmix/ui/hooks/use-controllable-state";
import { createRoot } from "react-dom/client";
import { ChatComposer, defaultModels } from "@voidmix/ui/components/chat-composer";
import { DataTable, type DataColumn, type DataRow } from "@voidmix/ui/components/data-table";
import { Command, useCommandState } from "base-cmdk";
import { CommandMenu, CommandMenuDialog } from "@voidmix/ui/components/command-menu";
import { AlertDialog, Dialog as ModalDialog } from "@voidmix/ui/components/dialog";
import { Checkbox } from "@voidmix/ui/components/checkbox";
import { CodeBlock } from "@voidmix/ui/components/code-block";
import { DropdownMenu } from "@voidmix/ui/components/dropdown-menu";
import { Popover } from "@voidmix/ui/components/popover";
import { Select } from "@voidmix/ui/components/select";
import { Switch } from "@voidmix/ui/components/switch";
import { DateRangePicker } from "@voidmix/ui/components/date-range-picker";
import { Combobox } from "@voidmix/ui/components/combobox";
import { NumberInput } from "@voidmix/ui/components/number-input";
import { ResizableHandle, ResizablePanel, Resizable } from "@voidmix/ui/components/resizable";
import { ResponseStream } from "@voidmix/ui/components/response-stream";
import { Toaster, toast } from "@voidmix/ui/components/toaster";
import {
  WorkspaceConversationScreen,
  type ThreadMessage,
} from "../../apps/docs/src/screens/workspace-conversation";
import { Composer } from "../../apps/docs/src/screens/new-conversation";

import { RootProvider } from "@fumadocs/base-ui/provider/base";
import CommandMenuExample from "../../apps/docs/src/examples/command-menu";
import NotificationStackExample from "../../apps/docs/src/examples/notification-stack";
import PreferencesExample from "../../apps/docs/src/examples/personal-preferences";
import { MotionRoot, OnboardingProvider } from "@voidmix/ui";
import { AnimateIcon, Notification01 } from "@voidmix/ui/icons";
import { AutoHeight } from "@voidmix/ui/motion/auto-height";
import { Highlight } from "@voidmix/ui/motion/highlight";
import { SlidingNumber } from "@voidmix/ui/motion/sliding-number";
import { AssistantSetupReviewScreen } from "../../apps/docs/src/screens/assistant-setup-review";
import { StyledContextMenu } from "@voidmix/ui/ui/context-menu";

function Preferences() {
  return (
    <RootProvider search={{ enabled: false }}>
      <PreferencesExample />
      <CommandMenuExample />
      <NotificationStackExample />
    </RootProvider>
  );
}

function Onboarding() {
  const [done, setDone] = useState(false);
  return (
    <OnboardingProvider layout="flat" onLogout={() => setDone(true)}>
      <AssistantSetupReviewScreen />
      <output>{done ? "signed out" : ""}</output>
    </OnboardingProvider>
  );
}

function Deliveries() {
  const release = useRef<() => void>(() => {});
  const [draft, setDraft] = useState("");
  const [revision, setRevision] = useState("first");
  const [count, setCount] = useState(0);
  function hold() {
    setCount((n) => n + 1);
    return new Promise<void>((resolve) => {
      release.current = resolve;
    });
  }
  return (
    <>
      <button onClick={() => release.current()}>Complete delivery</button>
      <button onClick={() => setRevision("second")}>Replace request</button>
      <output id="deliveries">{count}</output>
      <QuickChat messages={[]} onSend={async (text) => (text === "decline" ? false : hold())} />
      <ChatComposer tray={false} value={draft} onValueChange={setDraft} onSend={hold} />
      <DecisionQueue
        decisions={[
          {
            id: "same",
            requestId: revision,
            title: "Review",
            primary: "Confirm task",
            secondary: "Reject task",
          },
        ]}
        onDecide={hold}
      />
    </>
  );
}

function SharedClocks() {
  const [show, setShow] = useState(true);
  return (
    <>
      <button onClick={() => setShow(false)}>Unmount clocks</button>
      {show && (
        <>
          <ThinkingIndicator />
          <ThinkingIndicator />
        </>
      )}
    </>
  );
}

function AgentViews() {
  const [updated, update] = useState(false);
  const name = updated ? "Second run" : "First run";
  return (
    <>
      <button onClick={() => update(true)}>Update run</button>
      <AgentQueue
        workers={[{ id: "w", name: "Worker" }]}
        jobs={[{ id: "job", name, kind: "tool", status: "queued", enqueuedAt: 10 }]}
        now={500}
      />
      <ToolCallNetwork
        calls={[{ id: "call", name, agent: "w", kind: "tool", status: "done", start: 10, end: 40 }]}
        now={500}
        defaultOpenId="call"
      />
      <TokenFlow
        sources={[{ id: "s", label: name }]}
        models={[{ id: "m", label: "Model" }]}
        outcomes={[{ id: "o", label: "Response" }]}
        links={[
          { from: "s", to: "m", tokens: 35 },
          { from: "m", to: "o", tokens: 35 },
        ]}
      />
      <ReviewCenter
        items={[
          {
            id: "check",
            title: name,
            agent: "Worker",
            type: "Edit",
            risk: "low",
            confidence: 0.9,
            createdAt: 10,
            body: "Preview",
          },
        ]}
        now={500}
      />
      <MemoryGraph agent={{ id: "w", name: "Worker" }} memories={[{ id: "memo", text: name }]} />
    </>
  );
}

function DeliveryEdges() {
  const release = useRef<() => void>(() => {});
  function send(text: string) {
    if (text === "throw") throw new Error("offline");
    if (text === "false") return false;
    if (text === "reject later")
      return new Promise<void>((_, reject) => {
        release.current = () => reject(new Error("offline"));
      });
    return new Promise<void>((resolve) => {
      release.current = resolve;
    });
  }
  return (
    <VoidmixProvider messages={{ failure: "Custom failure", retry: "Try once more" }}>
      <button onClick={() => release.current()}>Finish</button>
      <section id="conversation">
        <ConversationComposer onSend={({ text }) => send(text)} />
      </section>
      <QuickChat messages={[]} suggestions={["Suggestion"]} onSend={send} />
      <section id="agent">
        <AgentComposer onSend={send} />
      </section>
      <RunArtifactBrowser
        agents={[
          { id: "team/a", name: "A" },
          { id: "team/b", name: "B" },
        ]}
      />
    </VoidmixProvider>
  );
}

function ChatRetries() {
  const [loading, setLoading] = useState(true);
  const [draft, edit] = useState("");
  const release = useRef<() => void>(() => {});
  function deliver(text: string) {
    if (text === "失败") throw new Error("offline");
    if (text === "保留")
      return new Promise<void>((resolve) => {
        release.current = resolve;
      });
    return true;
  }
  return (
    <VoidmixProvider locale="zh-CN">
      <button onClick={() => release.current()}>Complete delivery</button>
      <section id="agent">
        <AgentComposer
          loading={loading}
          onStop={() => setLoading(false)}
          onQueue={async () => {
            throw new Error("offline");
          }}
          onSend={deliver}
        />
      </section>
      <ChatComposer tools={null} value={draft} onValueChange={edit} onSend={deliver} />
    </VoidmixProvider>
  );
}

function Chat() {
  const [accept, setAccept] = useState(false);
  const [models, setModels] = useState<typeof defaultModels>([]);
  return (
    <>
      <button onClick={() => setAccept(true)}>Accept</button>
      <button onClick={() => setModels(defaultModels)}>Load models</button>
      <button onClick={() => setModels(defaultModels.slice(1, 2))}>Replace models</button>
      <ChatComposer models={models} onSend={() => accept} />
      <Composer
        onSend={() => {
          document.title = "IME submitted";
        }}
      />
      <ResponseStream status="streaming" text="正在检查用户输入" />
    </>
  );
}

const initialRows: DataRow[] = [{ id: "r", name: "First", amount: 25 }];
const columns: DataColumn[] = [
  { key: "name", label: "Name" },
  { key: "amount", label: "Amount", type: "number" },
];
function Table() {
  const [rows, setRows] = useState(initialRows);
  const [cols, setCols] = useState(columns);
  return (
    <>
      <button onClick={() => setRows([{ id: "s", name: "Replacement", amount: 30 }])}>
        Replace rows
      </button>
      <button onClick={() => setCols([])}>Remove columns</button>
      <DataTable title="Numbers" rows={rows} columns={cols} onRowsChange={setRows} />
      <output>{JSON.stringify(rows)}</output>
    </>
  );
}

function Controls() {
  const handle = useRef<HTMLDivElement>(null);
  const [extra, setExtra] = useState(false);
  return (
    <>
      <NumberInput name="arabic" label="Arabic" locale="ar-EG" />
      <NumberInput
        name="accounting"
        label="Accounting"
        locale="en-US"
        formatOptions={{ style: "currency", currency: "USD", currencySign: "accounting" }}
      />
      <button onClick={() => setExtra(true)}>Add panel</button>
      <Resizable style={{ display: "flex", width: 600, height: 90 }}>
        <ResizablePanel defaultSize={10} minSize={25}>
          A
        </ResizablePanel>
        <ResizableHandle
          ref={handle}
          onKeyDown={() => {
            document.title = "Host handler";
          }}
        />
        <ResizablePanel defaultSize={90}>B</ResizablePanel>
        {extra && <ResizablePanel>C</ResizablePanel>}
      </Resizable>
    </>
  );
}

const messages: ThreadMessage[] = [];
function Thread() {
  const [online, setOnline] = useState(false);
  const [mounted, setMounted] = useState(true);
  const [sent, setSent] = useState<string[]>([]);
  return (
    <>
      <button onClick={() => setOnline(!online)}>Toggle connection</button>
      <button onClick={() => setMounted(false)}>Unmount thread</button>
      <output>{JSON.stringify(sent)}</output>
      {mounted && (
        <WorkspaceConversationScreen
          messages={messages}
          decisions={[]}
          connection={online ? "online" : "offline"}
          upload={() => Promise.reject(new Error("Upload failed"))}
          onSend={(text) => setSent((prior) => [...prior, text])}
        />
      )}
    </>
  );
}

function Notifications() {
  const first = useRef<() => void>(undefined);
  const latest = useRef<() => void>(undefined);
  function start() {
    for (const [name, ref] of [
      ["Old", first],
      ["Latest", latest],
    ] as const) {
      void toast.promise(
        new Promise<void>((resolve) => {
          ref.current = resolve;
        }),
        {
          loading: name + " loading",
          success: name + " done",
          error: name + " failed",
        },
        { id: "shared", duration: Infinity },
      );
    }
  }
  return (
    <>
      <button onClick={start}>Start both</button>
      <button onClick={() => first.current?.()}>Finish old</button>
      <button onClick={() => latest.current?.()}>Finish latest</button>
      <Toaster inline />
    </>
  );
}

function Calendar() {
  return <DateRangePicker today={new Date(2026, 3, 21)} defaultOpen />;
}

function Dialog() {
  const attempts = useRef(0);
  return (
    <AlertDialog
      defaultOpen
      title="Publish release"
      onConfirm={async () => {
        if (!attempts.current++) throw new Error("Temporary failure");
      }}
    >
      Publish these changes?
    </AlertDialog>
  );
}

function CreateOption() {
  return (
    <Combobox
      label="Environment"
      multiple
      creatable
      options={[{ value: "staging", label: "Staging environment" }]}
      defaultValue={["staging"]}
    />
  );
}

function BatchedUpdates() {
  const [value, setValue] = useState(0);
  const [outer, updateOuter] = useControllableState({ value, defaultValue: 0, onChange: setValue });
  const [inner, updateInner] = useControllableState({ defaultValue: 0 });
  return (
    <>
      <button
        onClick={() => {
          for (const update of [updateOuter, updateInner]) {
            update((n) => n + 1);
            update((n) => n + 1);
          }
        }}
      >
        Increment twice
      </button>
      <output>
        {outer},{inner}
      </output>
    </>
  );
}

function MatchCount() {
  const count = useCommandState((state) => state.filtered.count);
  return <output aria-label="Matching commands">{count}</output>;
}

function CommandPrimitives() {
  const [chosen, setChosen] = useState("");
  return (
    <Command label="Project commands" loop>
      <Command.Input />
      <Command.List>
        <Command.Empty>No matching commands.</Command.Empty>
        <Command.Group heading="Files">
          <Command.Item value="Rename" disabled>
            Rename
          </Command.Item>
          <Command.Item value="Archive" keywords={["asset"]} onSelect={setChosen}>
            Archive
          </Command.Item>
        </Command.Group>
        <Command.Separator />
        <Command.Group heading="Workspace">
          <Command.Item value="Settings" keywords={["preferences"]} onSelect={setChosen}>
            Settings
          </Command.Item>
        </Command.Group>
      </Command.List>
      <MatchCount />
      <output aria-label="Chosen command">{chosen}</output>
    </Command>
  );
}

function ControlledCommands() {
  const [value, setValue] = useState("Archive");
  const [requested, setRequested] = useState("");
  return (
    <>
      <Command label="Fixed selection" value={value} onValueChange={setRequested}>
        <Command.Input />
        <Command.List>
          <Command.Item>Archive</Command.Item>
          <Command.Item>Settings</Command.Item>
        </Command.List>
      </Command>
      <button onClick={() => setValue(requested)}>Accept selection</button>
      <output>{requested}</output>
    </>
  );
}

function Commands() {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState("");
  const [empty, setEmpty] = useState(false);
  const [secondMenu, setSecondMenu] = useState(false);
  const groups = [
    {
      id: "suggestions",
      label: "Suggested",
      commands: [
        { id: "mail", label: "Café inbox", keywords: "letters" },
        { id: "write", label: "Compose", hint: "Email" },
      ],
    },
    { id: "actions", label: "Actions", commands: [{ id: "save", label: "Save" }] },
  ];
  const onRun = (id: string, query?: string) => setResult(JSON.stringify([id, query]));
  return (
    <>
      <div style={{ height: "150vh" }} />
      <CommandMenu
        groups={empty ? [] : groups}
        onRun={onRun}
        onClose={() => setResult("closed")}
        globalShortcut={false}
      />
      <button onClick={() => setOpen(true)}>Open palette</button>
      <button onClick={() => setEmpty(!empty)}>Change groups</button>
      <button onClick={() => setSecondMenu(true)}>Mount second palette</button>
      {secondMenu && <CommandMenu groups={groups} globalShortcut={false} />}
      <CommandMenuDialog open={open} onOpenChange={setOpen} groups={groups} onRun={onRun} />
      <output>{result}</output>
    </>
  );
}

function AnimatedPrimitives() {
  const [checked, setChecked] = useState(false);
  const [switched, setSwitched] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [env, setEnv] = useState("staging");
  const [picked, setPicked] = useState("");
  const [ctxChecked, setCtxChecked] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);

  return (
    <MotionRoot tempo={1} checkAnimation="draw">
      <div className="relative p-4">
        <Checkbox
          label="Accept checks"
          checked={checked}
          onChange={(event) => setChecked(event.target.checked)}
        />
        <Checkbox label="Partial checks" indeterminate />
        <Switch
          label="Live updates"
          checked={switched}
          onChange={(event) => setSwitched(event.target.checked)}
        />
        <Select
          label="Target environment"
          value={env}
          onChange={(next) => setEnv(next)}
          options={[
            { value: "staging", label: "Staging" },
            { value: "production", label: "Production" },
          ]}
        />
        <DropdownMenu
          trigger={({ triggerProps }) => (
            <button type="button" {...triggerProps}>
              Open menu
            </button>
          )}
          items={[{ label: "Run check", onSelect: () => setPicked("run") }]}
        />
        <button ref={anchor} type="button" onClick={() => setPopoverOpen((v) => !v)}>
          Toggle popover
        </button>
        <Popover
          open={popoverOpen}
          onClose={() => setPopoverOpen(false)}
          anchor={anchor}
          title="Popover title"
        >
          <p>Popover body</p>
        </Popover>
        <ModalDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          contained
          trigger={<button type="button">Open modal</button>}
          title="Modal title"
        >
          <p>Modal body</p>
        </ModalDialog>
        <AutoHeight deps={[expanded]}>
          <p>{expanded ? "Expanded details line one and two" : "Short summary"}</p>
        </AutoHeight>
        <button type="button" onClick={() => setExpanded((v) => !v)}>
          Toggle height
        </button>
        <div style={{ marginTop: 120 }}>
          <Highlight defaultValue="one">
            <button type="button" data-value="one">
              Tab One
            </button>
            <button type="button" data-value="two">
              Tab Two
            </button>
          </Highlight>
        </div>
        <SlidingNumber number={checked ? 200 : 100} />
        <AnimateIcon animateOnHover>
          <Notification01 size={18} />
        </AnimateIcon>
        <CodeBlock code="echo hello" language="bash" />
        <StyledContextMenu
          items={[
            {
              label: "Pin item",
              type: "checkbox",
              checked: ctxChecked,
              keepOpen: true,
              onSelect: () => setCtxChecked((v) => !v),
            },
          ]}
        >
          <div data-testid="ctx-target" tabIndex={0}>
            Context target
          </div>
        </StyledContextMenu>
        <output>{`${checked}|${switched}|${env}|${picked}|${ctxChecked}`}</output>
      </div>
    </MotionRoot>
  );
}

function Boundaries() {
  const host = useRef<HTMLDivElement>(null);
  const [outside, setOutside] = useState(0);
  const [enabled, setEnabled] = useState(false);
  const [log, setLog] = useState("");
  const [scopes, setScopes] = useState(["reports:read", "runs:read"]);
  const attempts = useRef(0);
  useOutsidePointerDown(host, () => setOutside((n) => n + 1));
  return (
    <>
      <div id="host" ref={host} />
      <output id="outside">{outside}</output>
      <output id="log">{log}</output>
      <button onClick={() => setEnabled(true)}>Enable shortcuts</button>
      <ApprovalCard
        title="Review"
        status="pending"
        shortcuts={enabled}
        onApprove={() => {
          setLog((l) => l + "approve");
        }}
        onDeny={() => setLog((l) => l + "deny")}
      >
        <textarea aria-label="Comment" />
      </ApprovalCard>
      <button onClick={() => setScopes(["reports:read"])}>Limit scopes</button>
      <ApiKeyManager
        initialKeys={[]}
        availableScopes={scopes}
        onCreate={(record) => setLog(record.scopes.join(","))}
      />
      <Dropzone
        onUpload={() => {
          if (!attempts.current++) throw new Error("Network unavailable");
          return Promise.resolve();
        }}
        onChange={(items) => {
          if (items.length) setLog(items[0]!.status);
        }}
      />
    </>
  );
}

function Requests() {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const release = useRef<() => void>(() => {});
  const attempts = useRef(0);
  return (
    <>
      <ApprovalCard
        title="Submit changes"
        onApprove={async () => {
          if (attempts.current++ === 0) throw new Error("Retry");
        }}
      />
      <button onClick={() => setTurns([{ id: "new", role: "user", text: "New thread" }])}>
        Switch thread
      </button>
      <button onClick={() => release.current()}>Finish old request</button>
      <RevenueConversationPanel
        turns={turns}
        onAsk={async (text) => {
          if (text === "Fail") throw new Error("Offline");
          if (text === "Wait")
            await new Promise<void>((resolve) => {
              release.current = resolve;
            });
          return { role: "assistant", text: "Answer for " + text };
        }}
      />
    </>
  );
}

function Heroes() {
  return (
    <>
      <HeroSection />
      <HeroSection preview={null} installCommand="" />
      <HeroSection preview={<p>Custom preview</p>} />
    </>
  );
}

const scenarios = {
  heroes: Heroes,
  localizedHero: () => (
    <VoidmixProvider locale="zh-CN">
      <HeroSection title="Studio" primaryLabel="加入" installCommand="npm install demo" />
    </VoidmixProvider>
  ),
  deliveries: Deliveries,
  requests: Requests,
  boundaries: Boundaries,
  onboarding: Onboarding,
  preferences: Preferences,
  commands: Commands,
  primitives: CommandPrimitives,
  controlledCommands: ControlledCommands,
  batch: BatchedUpdates,
  calendar: Calendar,
  dialog: Dialog,
  editor: NestedEditor,
  shadowEditor: NestedEditor,
  groups: Groups,
  combobox: CreateOption,
  sharedClocks: SharedClocks,
  agentViews: AgentViews,
  deliveryEdges: DeliveryEdges,
  chatRetries: ChatRetries,
  chat: Chat,
  table: Table,
  controls: Controls,
  thread: Thread,
  toast: Notifications,
  animated: AnimatedPrimitives,
};
function NestedEditor() {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState("test");
  return (
    <div ref={ref}>
      <OverlayContainer.Provider value={ref}>
        <ModalDialog
          open={open}
          onOpenChange={setOpen}
          contained
          title="Edit report"
          trigger={<button>Edit report</button>}
        >
          <textarea aria-label="Notes" defaultValue="Draft" />
          <Select
            label="Publish to"
            value={target}
            onChange={setTarget}
            options={[
              { value: "test", label: "Test" },
              { value: "live", label: "Live" },
            ]}
          />
        </ModalDialog>
      </OverlayContainer.Provider>
    </div>
  );
}
const hours = [
  { team: "Studio", hours: 4 },
  { team: "Studio", hours: 3 },
  { team: "QA", hours: 2 },
];
function Groups() {
  const table = useDataTable({
    data: hours,
    columns: [
      { accessorKey: "team" },
      {
        accessorKey: "hours",
        aggregationFn: "sum",
        aggregatedCell: (cell) => "Total " + cell.getValue(),
      },
    ],
    initialState: { grouping: ["team"] },
  });
  return <DataGrid table={table} label="Hours" />;
}
const scenario = location.pathname.slice(1) as keyof typeof scenarios;
const Fixture = scenarios[scenario];
const root = document.getElementById("root")!;
createRoot(scenario === "shadowEditor" ? root.attachShadow({ mode: "open" }) : root).render(
  <Fixture />,
);
