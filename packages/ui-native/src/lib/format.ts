import type { ThemeMode, ThemePreference } from "../tokens/colors";

export function formatBadgeCount(count: number, max = 99): string {
  const n = Math.trunc(count);
  const limit = Number.isFinite(max) && max > 0 ? Math.trunc(max) : 99;
  if (n > limit) return `${limit}+`;
  if (n < -limit) return `-${limit}+`;
  return String(n);
}

export function formatApprovalRemaining(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  if (clamped < 60) return `${clamped}s`;
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

export function formatElapsedSeconds(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${String(m % 60).padStart(2, "0")}m`;
}

export function resolveEffectiveMode(
  preference: ThemePreference,
  systemScheme: "light" | "dark" | null | undefined,
): ThemeMode {
  if (preference === "light" || preference === "dark") return preference;
  return systemScheme === "dark" ? "dark" : "light";
}
