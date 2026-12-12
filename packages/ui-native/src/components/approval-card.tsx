import { useEffect, useRef, useState, type ReactNode } from "react";
import { View, type ViewProps } from "react-native";
import { useControllableState } from "../hooks/use-controllable-state";
import { formatApprovalRemaining } from "../lib/format";
import { cn } from "../lib/utils";

export { formatApprovalRemaining };
import { useHaptics, useVoidmixTheme } from "../theme";
import { AGENT_RISK_TOKENS, type ApprovalRisk } from "../tokens";
import { Badge } from "./badge";
import { Button } from "./button";
import { Card } from "./card";
import { Checkbox } from "./checkbox";
import { Separator } from "./separator";
import { Text } from "./text";

export type ApprovalStatus = "pending" | "approved" | "denied";
export type DenyReason = "user" | "timeout";
export type ApprovalDetail = { label: string; value: ReactNode };

export type ApprovalCardProps = ViewProps & {
  title: string;
  description?: ReactNode;
  risk?: ApprovalRisk;
  icon?: ReactNode;
  details?: ApprovalDetail[];
  preview?: ReactNode;
  children?: ReactNode;
  status?: ApprovalStatus;
  defaultStatus?: ApprovalStatus;
  onApprove?: (decision: { always: boolean }) => void | Promise<unknown>;
  onDeny?: (decision: { reason: DenyReason }) => void;
  onEdit?: () => void;
  expiresIn?: number;
  onExpire?: () => void;
  allowAlways?: boolean;
  alwaysLabel?: string;
  approveLabel?: string;
  denyLabel?: string;
  editLabel?: string;
  label?: ReactNode;
};

export function ApprovalCard({
  title,
  description,
  risk,
  icon,
  details,
  preview,
  children,
  status: statusProp,
  defaultStatus = "pending",
  onApprove,
  onDeny,
  onEdit,
  expiresIn,
  onExpire,
  allowAlways = true,
  alwaysLabel = "Always allow this action",
  approveLabel = "Approve",
  denyLabel = "Deny",
  editLabel = "Edit",
  label,
  className,
  ...props
}: ApprovalCardProps) {
  const theme = useVoidmixTheme();
  const triggerHaptic = useHaptics();

  const [status, setStatus] = useControllableState<ApprovalStatus>({
    value: statusProp,
    defaultValue: defaultStatus,
  });

  const [always, setAlways] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const action = useRef<symbol | null>(null);
  const [denyReason, setDenyReason] = useState<DenyReason>("user");
  const [remaining, setRemaining] = useState<number | null>(() =>
    typeof expiresIn === "number" && expiresIn > 0 ? expiresIn : null,
  );

  const onDenyRef = useRef(onDeny);
  onDenyRef.current = onDeny;
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    if (status === "pending") {
      setAlways(false);
      setBusy(false);
      setFailed(false);
      setDenyReason("user");
      setRemaining(typeof expiresIn === "number" && expiresIn > 0 ? expiresIn : null);
    }
    return () => {
      action.current = null;
    };
  }, [status, expiresIn]);

  useEffect(() => {
    if (status !== "pending" || typeof expiresIn !== "number" || expiresIn <= 0) return;

    const deadline = Date.now() + expiresIn * 1000;
    const timer = setInterval(() => {
      if (action.current) return;
      const left = Math.max(0, (deadline - Date.now()) / 1000);
      setRemaining(left);
      if (left <= 0) {
        clearInterval(timer);
        setDenyReason("timeout");
        setStatus("denied");
        // Expiration is final even if the notification transport is offline.
        const token = Symbol();
        action.current = token;
        void Promise.allSettled([
          Promise.resolve().then(() => onExpireRef.current?.()),
          Promise.resolve().then(() => onDenyRef.current?.({ reason: "timeout" })),
        ]).then(() => {
          if (action.current === token) action.current = null;
        });
      }
    }, 250);

    return () => clearInterval(timer);
  }, [status, expiresIn, setStatus]);

  const resolved = status !== "pending";
  const riskMeta = risk ? AGENT_RISK_TOKENS[risk] : null;
  const progressRatio =
    typeof expiresIn === "number" && expiresIn > 0 && remaining !== null
      ? Math.max(0, Math.min(1, remaining / expiresIn))
      : null;

  const decide = async (approve: boolean) => {
    if (resolved || action.current || remaining === 0) return;
    const token = Symbol();
    action.current = token;
    setFailed(false);
    setBusy(true);
    try {
      triggerHaptic(approve ? (riskMeta?.haptic ?? "approve") : "destructive");
      if (approve) await onApprove?.({ always: allowAlways && always });
      else await onDeny?.({ reason: "user" });
      if (action.current === token) {
        setDenyReason("user");
        setStatus(approve ? "approved" : "denied");
      }
    } catch {
      if (action.current === token) setFailed(true);
    } finally {
      if (action.current === token) {
        action.current = null;
        setBusy(false);
      }
    }
  };

  return (
    <Card
      {...props}
      elevation="card"
      className={cn("gap-3", risk === "high" && !resolved && "border-destructive/50", className)}
    >
      <View className="flex-row items-start justify-between gap-2.5">
        <View className="min-w-0 flex-1 flex-row items-start gap-2.5">
          {icon != null && (
            <View className="mt-0.5 size-6 shrink-0 items-center justify-center rounded-sm bg-muted">
              {icon}
            </View>
          )}
          <View className="min-w-0 flex-1 gap-0.5">
            {label != null &&
              label !== false &&
              label !== "" &&
              (typeof label === "string" || typeof label === "number" ? (
                <Text variant="micro" tone="muted" className="uppercase tracking-wide">
                  {label}
                </Text>
              ) : (
                label
              ))}
            <Text variant="heading" className="text-[15px] leading-[21px]">
              {title}
            </Text>
            {description != null &&
              description !== false &&
              description !== "" &&
              (typeof description === "string" || typeof description === "number" ? (
                <Text variant="body" tone="muted" className="text-[13px] leading-[19px]">
                  {description}
                </Text>
              ) : (
                description
              ))}
          </View>
        </View>

        {resolved ? (
          <Badge tone={status === "approved" ? "success" : "danger"} size="md" dot>
            {status === "approved" ? "Approved" : denyReason === "timeout" ? "Expired" : "Denied"}
          </Badge>
        ) : riskMeta ? (
          <Badge tone={riskMeta.tone} size="md">
            {riskMeta.label} risk
          </Badge>
        ) : null}
      </View>

      {!resolved && details && details.length > 0 && (
        <View className="gap-1.5 rounded-control bg-muted p-3">
          {details.map((item, idx) => (
            <View
              key={`${item.label}-${idx}`}
              className="flex-row items-start justify-between gap-3"
            >
              <Text variant="caption" tone="muted" className="shrink-0">
                {item.label}
              </Text>
              {typeof item.value === "string" || typeof item.value === "number" ? (
                <Text
                  variant="mono"
                  className="min-w-0 flex-1 text-right text-[12px] leading-[16px]"
                  numberOfLines={2}
                >
                  {item.value}
                </Text>
              ) : (
                <View className="min-w-0 flex-1 items-end">{item.value}</View>
              )}
            </View>
          ))}
        </View>
      )}

      {!resolved && preview != null && <View className="min-w-0">{preview}</View>}
      {!resolved && children != null && <View className="min-w-0">{children}</View>}

      {!resolved && progressRatio !== null && remaining !== null && (
        <View className="gap-1.5">
          <View className="flex-row items-center justify-between">
            <Text variant="caption" tone="muted">
              Auto-deny timeout
            </Text>
            <Text
              variant="caption"
              tone={remaining <= 10 ? "destructive" : "muted"}
              tabular
              className="font-medium"
            >
              {formatApprovalRemaining(remaining)}
            </Text>
          </View>
          <View className="h-1 w-full overflow-hidden rounded-full bg-muted">
            <View
              className={cn("h-full rounded-full", remaining <= 10 ? "bg-destructive" : "bg-ring")}
              style={{ width: `${Math.round(progressRatio * 100)}%` }}
            />
          </View>
        </View>
      )}

      {!resolved && (
        <>
          <Separator />
          {failed && <Text accessibilityRole="alert">Action failed. Try again.</Text>}
          {allowAlways && (
            <Checkbox
              checked={always}
              onCheckedChange={setAlways}
              disabled={busy}
              label={alwaysLabel}
            />
          )}

          <View className="flex-row items-center gap-2">
            {onEdit && (
              <Button variant="ghost" size="md" disabled={busy} onPress={onEdit}>
                {editLabel}
              </Button>
            )}
            <View className="flex-1 flex-row items-center justify-end gap-2">
              <Button
                variant={risk === "high" ? "destructive" : "secondary"}
                size="md"
                disabled={busy}
                onPress={() => void decide(false)}
                className="flex-1"
              >
                {denyLabel}
              </Button>
              <Button
                variant="primary"
                size="md"
                loading={busy}
                onPress={() => {
                  void decide(true);
                }}
                className="flex-1"
              >
                {approveLabel}
              </Button>
            </View>
          </View>
        </>
      )}

      {resolved && (
        <View
          className="rounded-control bg-muted px-3 py-2"
          style={{ borderColor: theme.colors.border }}
        >
          <Text variant="caption" tone="muted">
            {status === "approved"
              ? always
                ? "Approved and saved as an always-allow rule."
                : "Approved for this action."
              : denyReason === "timeout"
                ? "Request timed out before a decision was made."
                : "Action was denied."}
          </Text>
        </View>
      )}
    </Card>
  );
}
