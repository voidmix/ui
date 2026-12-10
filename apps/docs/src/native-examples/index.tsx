import type {} from "uniwind/types";
import { useState } from "react";
import { View } from "react-native";
import {
  ApprovalCard,
  Avatar,
  AvatarGroup,
  Badge,
  BottomSheet,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  ChangeSummary,
  ChatComposer,
  Checkbox,
  EmptyState,
  ListGroup,
  ListRow,
  ProgressTracker,
  SegmentedControl,
  Separator,
  Skeleton,
  Spinner,
  Switch,
  Text,
  TextField,
  ThinkingLoader,
  Toast,
} from "@voidmix/ui-native";

function OverviewDemo() {
  const [autoApprove, setAutoApprove] = useState(false);

  return (
    <View className="gap-4">
      <View className="flex-row items-center justify-between">
        <View className="gap-0.5">
          <Text variant="heading">Pending review</Text>
          <Text variant="caption" tone="muted">
            macbook-pro-local · 1 action waiting
          </Text>
        </View>
        <Badge tone="warning" live>
          Waiting
        </Badge>
      </View>

      <ApprovalCard
        label="Production deploy"
        title="Merge release v0.2.4"
        description="All 24 repository checks and size budgets passed."
        risk="medium"
        expiresIn={90}
        details={[
          { label: "Repository", value: "voidmix/kipivo" },
          { label: "Commit", value: "8f4c1a2" },
        ]}
        onApprove={async () => {
          await new Promise((resolve) => setTimeout(resolve, 450));
        }}
        onDeny={() => {}}
      />

      <ListGroup title="Runner policy">
        <ListRow
          title="Auto-approve low-risk checks"
          description="Skip prompts for read-only lint & typecheck"
          trailing={<Switch checked={autoApprove} onCheckedChange={setAutoApprove} />}
        />
        <ListRow
          title="Connected runners"
          description="macbook-pro-local · healthy"
          badge="2 online"
          badgeTone="success"
          chevron
          onPress={() => {}}
        />
      </ListGroup>
    </View>
  );
}

function ApprovalCardDemo() {
  const [edited, setEdited] = useState(false);

  return (
    <View className="gap-3">
      <ApprovalCard
        label="Production action"
        title="Merge pull request #418"
        description={
          edited
            ? "Commit message updated · ready for merge."
            : "All 24 checks passed on main. Squash merge requested."
        }
        risk="high"
        expiresIn={60}
        details={[
          { label: "Repository", value: "voidmix/kipivo" },
          { label: "Strategy", value: "squash" },
          { label: "Files", value: "+142 / -18 (6 files)" },
        ]}
        onEdit={() => setEdited((prev) => !prev)}
        onApprove={async () => {
          await new Promise((resolve) => setTimeout(resolve, 500));
        }}
        onDeny={() => {}}
      />
    </View>
  );
}

function ButtonDemo() {
  const [loading, setLoading] = useState(false);

  const triggerSave = () => {
    setLoading(true);
    setTimeout(() => setLoading(false), 900);
  };

  return (
    <View className="gap-4">
      <View className="gap-2">
        <Text variant="caption" tone="muted">
          Variants
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Button variant="primary" onPress={() => {}}>
            Approve
          </Button>
          <Button variant="secondary" onPress={() => {}}>
            Cancel
          </Button>
          <Button variant="ghost" onPress={() => {}}>
            Inspect
          </Button>
          <Button variant="destructive" onPress={() => {}}>
            Abort run
          </Button>
        </View>
      </View>

      <Separator />

      <View className="gap-2">
        <Text variant="caption" tone="muted">
          Sizes & loading
        </Text>
        <View className="flex-row flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onPress={() => {}}>
            Small
          </Button>
          <Button size="md" variant="primary" loading={loading} onPress={triggerSave}>
            {loading ? "Saving…" : "Tap to save"}
          </Button>
          <Button size="lg" variant="secondary" onPress={() => {}}>
            Large
          </Button>
        </View>
      </View>

      <Button fullWidth variant="primary" onPress={triggerSave}>
        Full-width primary action
      </Button>
    </View>
  );
}

function BadgeDemo() {
  return (
    <View className="gap-4">
      <View className="gap-2">
        <Text variant="caption" tone="muted">
          Semantic tones & live pulse
        </Text>
        <View className="flex-row flex-wrap items-center gap-2">
          <Badge tone="neutral">Queued</Badge>
          <Badge tone="info" live>
            Running
          </Badge>
          <Badge tone="success" dot>
            Passed
          </Badge>
          <Badge tone="warning" live>
            Approval
          </Badge>
          <Badge tone="danger" dot>
            Failed
          </Badge>
          <Badge tone="purple">Agent</Badge>
        </View>
      </View>

      <Separator />

      <View className="gap-2">
        <Text variant="caption" tone="muted">
          Medium size & capped counters
        </Text>
        <View className="flex-row flex-wrap items-center gap-2">
          <Badge size="md" tone="info" live>
            Streaming output
          </Badge>
          <Badge size="md" tone="neutral" count={4} />
          <Badge size="md" tone="danger" count={128} max={99} />
        </View>
      </View>
    </View>
  );
}

function CardDemo() {
  const [selected, setSelected] = useState<"local" | "cloud">("local");

  return (
    <View className="gap-3">
      <Card interactive selected={selected === "local"} onPress={() => setSelected("local")}>
        <CardHeader
          title="macbook-pro-local"
          description="Connected · 2 active worktrees"
          action={
            <Badge tone="success" live>
              Online
            </Badge>
          }
        />
        <CardContent>
          <Text variant="caption" tone="muted">
            Executes Git checks locally inside ~/.kipivo/worktrees.
          </Text>
        </CardContent>
      </Card>

      <Card interactive selected={selected === "cloud"} onPress={() => setSelected("cloud")}>
        <CardHeader
          title="sandbox-us-east-1"
          description="Persistent cloud runner · idle"
          action={<Badge tone="neutral">Standby</Badge>}
        />
        <CardFooter>
          <Button size="sm" variant="secondary" onPress={() => setSelected("cloud")}>
            Select runner
          </Button>
        </CardFooter>
      </Card>
    </View>
  );
}

function TextFieldDemo() {
  const [workspace, setWorkspace] = useState("kipivo-core");
  const [branch, setBranch] = useState("feat/native-ui");

  return (
    <View className="gap-4">
      <TextField
        label="Workspace name"
        hint="Shown in notifications and runner bindings."
        value={workspace}
        onChangeText={setWorkspace}
        clearable
        counter
        maxLength={32}
        placeholder="Enter workspace name"
      />
      <TextField
        label="Target branch"
        optional
        value={branch}
        onChangeText={setBranch}
        error={branch.includes(" ") ? "Branch names cannot contain spaces." : undefined}
        placeholder="main"
      />
    </View>
  );
}

function SwitchDemo() {
  const [autoChecks, setAutoChecks] = useState(true);
  const [pushAlerts, setPushAlerts] = useState(true);
  const [quietMode, setQuietMode] = useState(false);

  return (
    <Card>
      <View className="gap-4">
        <Switch
          placement="end"
          label="Auto-approve low-risk checks"
          description="Skip prompts for read-only repository checks."
          checked={autoChecks}
          onCheckedChange={setAutoChecks}
        />
        <Separator />
        <Switch
          placement="end"
          label="Push notifications"
          description="Alert immediately when an agent waits on approval."
          checked={pushAlerts}
          onCheckedChange={setPushAlerts}
        />
        <Separator />
        <Switch
          size="sm"
          label="Compact status banners"
          checked={quietMode}
          onCheckedChange={setQuietMode}
        />
      </View>
    </Card>
  );
}

function CheckboxDemo() {
  const [requireTag, setRequireTag] = useState(true);
  const [requireChecks, setRequireChecks] = useState(false);
  const [partial, setPartial] = useState(true);

  return (
    <View className="gap-3">
      <Checkbox
        variant="card"
        label="Require approval before pushing tags"
        description="Applies to all release runners in this workspace."
        checked={requireTag}
        onCheckedChange={setRequireTag}
      />
      <Checkbox
        variant="card"
        label="Require green CI before merge"
        description="Blocks squash merge when any check fails."
        checked={requireChecks}
        onCheckedChange={setRequireChecks}
        error={!requireChecks ? "Recommended for production branches." : undefined}
      />
      <Checkbox
        label="Select all workspaces"
        indeterminate={partial}
        checked={!partial}
        onCheckedChange={() => setPartial((prev) => !prev)}
      />
    </View>
  );
}

function ListRowDemo() {
  const [strategy, setStrategy] = useState<"squash" | "rebase">("squash");

  return (
    <View className="gap-4">
      <ListGroup title="Execution" footer="Changes sync across Web, Desktop, and Mobile.">
        <ListRow
          title="Connected runners"
          description="macbook-pro-local · healthy"
          badge="2 online"
          badgeTone="success"
          chevron
          onPress={() => {}}
        />
        <ListRow
          title="Merge strategy"
          description={strategy === "squash" ? "Squash commits" : "Rebase and fast-forward"}
          badge={strategy}
          chevron
          onPress={() => setStrategy((prev) => (prev === "squash" ? "rebase" : "squash"))}
        />
        <ListRow title="Disconnect device" destructive onPress={() => {}} />
      </ListGroup>
    </View>
  );
}

function TextDemo() {
  return (
    <Card>
      <View className="gap-2">
        <Text variant="display">42 runs</Text>
        <Text variant="title">Release pipeline</Text>
        <Text variant="heading">Verification summary</Text>
        <Text variant="body">All workspace checks passed with zero regressions.</Text>
        <Text variant="label" tone="accent">
          Ready for human approval
        </Text>
        <Text variant="caption" tone="muted">
          Updated 12 seconds ago on macbook-pro-local
        </Text>
        <Text variant="mono" tone="info" tabular>
          commit 8f4c1a2 · 00:42 · +142 -18
        </Text>
      </View>
    </Card>
  );
}

function SeparatorDemo() {
  return (
    <Card>
      <View className="gap-4">
        <Text variant="label">Run timeline</Text>
        <Separator />
        <Text variant="caption" tone="muted">
          Hairline divider between sections
        </Text>
        <Separator label="Or continue with" />
        <View className="flex-row items-center gap-3">
          <Text variant="caption" tone="muted">
            Checks: 24/24
          </Text>
          <Separator orientation="vertical" />
          <Text variant="caption" tone="muted">
            Duration: 42s
          </Text>
        </View>
      </View>
    </Card>
  );
}

function SpinnerDemo() {
  return (
    <Card>
      <View className="gap-4">
        <View className="flex-row items-center gap-3">
          <Spinner size="sm" tone="primary" label="Loading run events" />
          <Text variant="body">Streaming runner output…</Text>
        </View>
        <Separator />
        <View className="flex-row items-center justify-around py-2">
          <View className="items-center gap-1.5">
            <Spinner size="sm" tone="muted" />
            <Text variant="micro" tone="muted">
              muted
            </Text>
          </View>
          <View className="items-center gap-1.5">
            <Spinner size="sm" tone="primary" />
            <Text variant="micro" tone="muted">
              primary
            </Text>
          </View>
          <View className="items-center gap-1.5">
            <Spinner size="sm" tone="destructive" />
            <Text variant="micro" tone="muted">
              destructive
            </Text>
          </View>
        </View>
      </View>
    </Card>
  );
}

function SegmentedControlDemo() {
  const [filter, setFilter] = useState<"all" | "pending" | "merged">("pending");
  const [tab, setTab] = useState<"activity" | "diffs" | "checks">("activity");

  return (
    <View className="gap-4">
      <View className="gap-2">
        <Text variant="caption" tone="muted">
          Tray variant (fullWidth)
        </Text>
        <SegmentedControl
          fullWidth
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: 12 },
            { value: "pending", label: "Pending", count: 3 },
            { value: "merged", label: "Merged" },
          ]}
        />
      </View>

      <View className="gap-2">
        <Text variant="caption" tone="muted">
          Underline variant
        </Text>
        <SegmentedControl
          variant="underline"
          value={tab}
          onChange={setTab}
          options={[
            { value: "activity", label: "Activity" },
            { value: "diffs", label: "Diffs", count: 6 },
            { value: "checks", label: "Checks" },
          ]}
        />
      </View>
    </View>
  );
}

function BottomSheetDemo() {
  const [open, setOpen] = useState(true);
  const [strategy, setStrategy] = useState<"squash" | "rebase">("squash");

  return (
    <View className="min-h-[300px] justify-between gap-4">
      <Card>
        <CardHeader
          title="Merge strategy"
          description={`Current: ${strategy === "squash" ? "Squash and merge" : "Rebase and fast-forward"}`}
        />
        <Button variant="secondary" onPress={() => setOpen(true)}>
          Open bottom sheet
        </Button>
      </Card>

      <BottomSheet
        inline
        open={open}
        onOpenChange={setOpen}
        title="Select merge strategy"
        description="Applied after all repository checks pass."
        footer={
          <>
            <Button variant="ghost" onPress={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onPress={() => setOpen(false)}>
              Save
            </Button>
          </>
        }
      >
        <ListGroup>
          <ListRow
            title="Squash and merge"
            description="Combine all commits into one clean commit"
            selected={strategy === "squash"}
            onPress={() => setStrategy("squash")}
          />
          <ListRow
            title="Rebase and fast-forward"
            description="Keep linear commit history without merge commits"
            selected={strategy === "rebase"}
            onPress={() => setStrategy("rebase")}
          />
        </ListGroup>
      </BottomSheet>
    </View>
  );
}

function AvatarDemo() {
  return (
    <Card>
      <View className="gap-4">
        <View className="gap-2">
          <Text variant="caption" tone="muted">
            People & status indicators
          </Text>
          <View className="flex-row items-center gap-3">
            <Avatar name="Linnea Park" size={24} status="online" />
            <Avatar name="David Chen" size={32} status="away" />
            <Avatar name="Mira Sato" size={40} status="busy" />
            <Avatar name="Release Bot" kind="agent" size={32} status="online" />
          </View>
        </View>
        <Separator />
        <View className="gap-2">
          <Text variant="caption" tone="muted">
            Avatar group with overflow
          </Text>
          <AvatarGroup max={4} size={32}>
            <Avatar name="Linnea Park" />
            <Avatar name="David Chen" />
            <Avatar name="Mira Sato" />
            <Avatar name="Noah Kim" />
            <Avatar name="Alex Rivera" />
            <Avatar name="Sam Lee" />
          </AvatarGroup>
        </View>
      </View>
    </Card>
  );
}

function SkeletonDemo() {
  return (
    <Card>
      <View className="gap-3">
        <View className="flex-row items-center gap-3">
          <Skeleton width={36} height={36} radius={18} />
          <View className="flex-1 gap-2">
            <Skeleton width="62%" height={13} />
            <Skeleton width="40%" height={10} />
          </View>
        </View>
        <Separator />
        <Skeleton width="100%" height={12} />
        <Skeleton width="86%" height={12} />
        <Skeleton width="54%" height={12} />
      </View>
    </Card>
  );
}

function EmptyStateDemo() {
  return (
    <EmptyState
      icon={
        <Text variant="heading" tone="muted">
          ✦
        </Text>
      }
      title="No pending approvals"
      text="When an agent requests merge or deploy permission, it will show up here for review."
      action={
        <Button size="sm" variant="secondary" onPress={() => {}}>
          Configure rules
        </Button>
      }
    />
  );
}

function ToastDemo() {
  const [visible, setVisible] = useState(true);

  return (
    <View className="gap-3">
      {visible ? (
        <Toast
          tone="success"
          title="Pull request #418 merged"
          description="macbook-pro-local cleaned up the worktree."
          onDismiss={() => setVisible(false)}
        />
      ) : (
        <Button variant="secondary" onPress={() => setVisible(true)}>
          Show success toast
        </Button>
      )}
      <Toast
        tone="warning"
        title="Runner offline"
        description="Queued runs will resume once reconnected."
        action={
          <Button size="sm" variant="secondary" onPress={() => {}}>
            Retry
          </Button>
        }
      />
      <Toast
        tone="danger"
        title="Check suite failed"
        description="2 unit tests failed in packages/ui."
      />
    </View>
  );
}

function ThinkingLoaderDemo() {
  const [done, setDone] = useState(false);

  return (
    <View className="gap-4">
      <Card>
        <View className="gap-3">
          <ThinkingLoader
            done={done}
            phases={[
              "Analyzing diff",
              "Running typecheck",
              "Checking size budgets",
              "Drafting recap",
            ]}
            interval={1600}
          />
          <ThinkingLoader size="sm" variant="plain" done={done} />
          <Separator />
          <Button size="sm" variant="secondary" onPress={() => setDone((prev) => !prev)}>
            {done ? "Restart thinking" : "Mark complete"}
          </Button>
        </View>
      </Card>
    </View>
  );
}

function ProgressTrackerDemo() {
  return (
    <ProgressTracker
      title="Release checklist"
      steps={[
        { id: "install", label: "Install frozen dependencies", done: true },
        { id: "checks", label: "Run lint, typecheck, and tests", done: true },
        { id: "review", label: "Approve production deploy", done: false },
        { id: "publish", label: "Publish @voidmix/ui-native", done: false },
      ]}
    />
  );
}

function ChangeSummaryDemo() {
  return (
    <ChangeSummary
      title="Release v0.2 impact"
      period="vs main"
      changes={[
        { label: "First-paint CSS (gzip)", change: "-1.4 kB", tone: "good", direction: "down" },
        { label: "Test assertions", change: "+252", tone: "good", direction: "up" },
        { label: "Client bundle size", change: "+0.5 kB", tone: "neutral", direction: "up" },
        { label: "Failed checks", change: "0", tone: "good", direction: "down" },
      ]}
    />
  );
}

function ChatComposerDemo() {
  const [sending, setSending] = useState(false);
  const [lastSent, setLastSent] = useState<string | null>(null);
  const [attachments, setAttachments] = useState([{ id: "1", name: "approval-card.tsx" }]);

  return (
    <View className="gap-3">
      {lastSent && (
        <Card elevation="xs">
          <Text variant="caption" tone="muted">
            Dispatched prompt
          </Text>
          <Text variant="body">{lastSent}</Text>
        </Card>
      )}
      <ChatComposer
        sending={sending}
        attachments={attachments.map((file) => ({
          ...file,
          onRemove: () => setAttachments((prev) => prev.filter((item) => item.id !== file.id)),
        }))}
        onAttach={() =>
          setAttachments((prev) => [
            ...prev,
            { id: String(Date.now()), name: `diff-${prev.length + 1}.patch` },
          ])
        }
        onVoice={() => setLastSent("Voice draft started…")}
        onSend={(message, { model }) => {
          setLastSent(`[${model}] ${message}`);
          setSending(true);
          setTimeout(() => setSending(false), 1200);
        }}
        onStop={() => setSending(false)}
      />
    </View>
  );
}

export const nativeExamples = {
  overview: OverviewDemo,
  "approval-card": ApprovalCardDemo,
  avatar: AvatarDemo,
  badge: BadgeDemo,
  "bottom-sheet": BottomSheetDemo,
  button: ButtonDemo,
  card: CardDemo,
  "change-summary": ChangeSummaryDemo,
  "chat-composer": ChatComposerDemo,
  checkbox: CheckboxDemo,
  "empty-state": EmptyStateDemo,
  "list-row": ListRowDemo,
  "progress-tracker": ProgressTrackerDemo,
  "segmented-control": SegmentedControlDemo,
  separator: SeparatorDemo,
  skeleton: SkeletonDemo,
  spinner: SpinnerDemo,
  switch: SwitchDemo,
  text: TextDemo,
  "text-field": TextFieldDemo,
  "thinking-loader": ThinkingLoaderDemo,
  toast: ToastDemo,
} as const;

export type NativePreviewId = keyof typeof nativeExamples;
