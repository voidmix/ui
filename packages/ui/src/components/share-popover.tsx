"use client";

import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import Globe02Icon from "@hugeicons/core-free-icons/Globe02Icon";
import Link01Icon from "@hugeicons/core-free-icons/Link01Icon";
import LockIcon from "@hugeicons/core-free-icons/LockIcon";
import Share08Icon from "@hugeicons/core-free-icons/Share08Icon";
import UserAdd01Icon from "@hugeicons/core-free-icons/UserAdd01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ComponentPropsWithoutRef, type FormEvent, useRef, useState } from "react";
import { useControllableState, useCopyFeedback } from "../hooks";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
import { Button } from "./button";
import { Popover } from "./popover";
import { Select, type SelectOption } from "./select";

export type ShareAccessLevel = "restricted" | "workspace" | "public";
export type CollaboratorRole = "owner" | "editor" | "viewer";

export interface ShareCollaborator {
  id: string;
  name: string;
  email: string;
  role: CollaboratorRole;
}

export interface SharePopoverProps extends Omit<ComponentPropsWithoutRef<"div">, "onChange"> {
  shareUrl: string;
  title?: string;
  access?: ShareAccessLevel;
  defaultAccess?: ShareAccessLevel;
  onAccessChange?: (level: ShareAccessLevel) => void;
  collaborators?: ShareCollaborator[];
  onInvite?: (email: string, role: Exclude<CollaboratorRole, "owner">) => void;
  onRoleChange?: (collaboratorId: string, role: CollaboratorRole) => void;
  triggerLabel?: string;
}

const ROLE_OPTIONS: SelectOption[] = [
  { value: "editor", label: "Can edit" },
  { value: "viewer", label: "Can view" },
];

const ACCESS_OPTIONS: readonly {
  id: ShareAccessLevel;
  label: string;
  hint: string;
}[] = [
  { id: "restricted", label: "Restricted", hint: "Only invited people" },
  { id: "workspace", label: "Workspace", hint: "Anyone in your org" },
  { id: "public", label: "Public link", hint: "Anyone with the URL" },
];

export function SharePopover({
  shareUrl,
  title = "Share document",
  access: controlledAccess,
  defaultAccess = "workspace",
  onAccessChange,
  collaborators = [],
  onInvite,
  onRoleChange,
  triggerLabel = "Share",
  className,
  ...props
}: SharePopoverProps) {
  const [open, setOpen] = useState(false);
  const [access, setAccess] = useControllableState<ShareAccessLevel>({
    value: controlledAccess,
    defaultValue: defaultAccess,
    onChange: onAccessChange,
  });
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Exclude<CollaboratorRole, "owner">>("editor");
  const { copied, copy } = useCopyFeedback();
  const anchorRef = useRef<HTMLButtonElement>(null);

  const handleInvite = (event: FormEvent) => {
    event.preventDefault();
    const email = inviteEmail.trim();
    if (!email) return;
    onInvite?.(email, inviteRole);
    setInviteEmail("");
  };

  return (
    <div data-slot="share-popover" className={cn("inline-block", className)} {...props}>
      <Button
        ref={anchorRef}
        type="button"
        variant="secondary"
        size="sm"
        icon={<HugeiconsIcon icon={Share08Icon} />}
        onClick={() => setOpen((v) => !v)}
      >
        {triggerLabel}
      </Button>

      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchor={anchorRef}
        side="bottom"
        align="end"
        width={340}
        title={title}
      >
        <div className="space-y-3.5">
          {onInvite && (
            <form onSubmit={handleInvite} className="flex items-center gap-1.5">
              <input
                type="email"
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                placeholder="Invite by email…"
                aria-label="Collaborator email"
                className={cn(
                  "h-8 min-w-0 flex-1 rounded-control border border-border bg-background px-2.5 text-xs text-foreground outline-none placeholder:text-muted-foreground",
                  focus,
                )}
              />
              <Select
                size="sm"
                aria-label="Invite role"
                options={ROLE_OPTIONS}
                value={inviteRole}
                onChange={(val) => setInviteRole(val as Exclude<CollaboratorRole, "owner">)}
                className="w-[104px]"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!inviteEmail.trim()}
                icon={<HugeiconsIcon icon={UserAdd01Icon} />}
              >
                Invite
              </Button>
            </form>
          )}

          {collaborators.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-muted-foreground">
                People with access
              </div>
              <ul className="m-0 grid list-none gap-1.5 p-0">
                {collaborators.map((person) => (
                  <li
                    key={person.id}
                    className="flex items-center justify-between gap-2 rounded-control px-1 py-1"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-foreground"
                      >
                        {person.name.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-foreground">
                          {person.name}
                        </div>
                        <div className="truncate text-[10px] text-muted-foreground">
                          {person.email}
                        </div>
                      </div>
                    </div>
                    {person.role === "owner" || !onRoleChange ? (
                      <span className="px-2 text-[11px] text-muted-foreground capitalize">
                        {person.role}
                      </span>
                    ) : (
                      <Select
                        size="sm"
                        aria-label={`Role for ${person.name}`}
                        options={ROLE_OPTIONS}
                        value={person.role}
                        onChange={(role) => onRoleChange(person.id, role as CollaboratorRole)}
                        className="w-[104px]"
                      />
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-1.5 border-t border-border pt-3">
            <div className="text-[11px] font-medium text-muted-foreground">General access</div>
            <div role="group" aria-label="General access scope" className="grid grid-cols-3 gap-1">
              {ACCESS_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={access === opt.id}
                  onClick={() => setAccess(opt.id)}
                  className={cn(
                    "flex cursor-pointer flex-col items-start gap-0.5 rounded-control border border-border bg-background px-2 py-1.5 text-left transition-colors hover:bg-muted aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground",
                    focus,
                  )}
                >
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium">
                    <HugeiconsIcon
                      icon={opt.id === "public" ? Globe02Icon : LockIcon}
                      size={11}
                      aria-hidden="true"
                    />
                    {opt.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
            <span className="truncate font-mono text-[11px] text-muted-foreground">{shareUrl}</span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={<HugeiconsIcon icon={copied ? CheckmarkCircle02Icon : Link01Icon} />}
              onClick={() => copy(shareUrl)}
            >
              {copied ? "Copied" : "Copy link"}
            </Button>
          </div>
        </div>
      </Popover>
    </div>
  );
}
