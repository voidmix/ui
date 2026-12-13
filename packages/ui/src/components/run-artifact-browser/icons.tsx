import { cn } from "../../lib/utils";
import type { ReactNode } from "react";
export const ChevronLeft = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none [&:dir(rtl)]:scale-x-[-1]"
    aria-hidden="true"
  >
    <path
      d="M15 6l-6 6 6 6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const ChevronRight = ({ className }: { className?: string }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    className={cn("block flex-none [&:dir(rtl)]:scale-x-[-1]", className)}
    aria-hidden="true"
  >
    <path
      d="M9 6l6 6-6 6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const GridIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
    <rect
      x="13.5"
      y="4"
      width="6.5"
      height="6.5"
      rx="1.5"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <rect
      x="4"
      y="13.5"
      width="6.5"
      height="6.5"
      rx="1.5"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <rect
      x="13.5"
      y="13.5"
      width="6.5"
      height="6.5"
      rx="1.5"
      stroke="currentColor"
      strokeWidth="1.8"
    />
  </svg>
);

export const ListIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <path
      d="M9 6h11M9 12h11M9 18h11"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="4.5" cy="6" r="1.2" fill="currentColor" />
    <circle cx="4.5" cy="12" r="1.2" fill="currentColor" />
    <circle cx="4.5" cy="18" r="1.2" fill="currentColor" />
  </svg>
);

export const SearchIcon = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" />
    <path d="M16 16l4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const CloseIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const Disclosure = ({ open }: { open: boolean }) => (
  <svg
    className="block flex-none transition-transform duration-150 ease-[cubic-bezier(0.32,0.72,0.24,1)] [&:dir(rtl)]:rotate-180 data-[open]:rotate-90 [&:dir(rtl)]:data-[open]:rotate-90 motion-reduce:transition-none"
    data-open={open ? "" : undefined}
    width="10"
    height="10"
    viewBox="0 0 10 10"
    aria-hidden="true"
  >
    <path
      d="M3.5 2l3 3-3 3"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* Menu icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 16px */
export const MenuSvg = ({ children }: { children: ReactNode }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const FolderOpenIcon = () => (
  <MenuSvg>
    <path d="M3.5 18V6.5a2 2 0 0 1 2-2h3.4l2 2h6.6a2 2 0 0 1 2 2V10" />
    <path d="M3.5 18l2.4-6.2a2 2 0 0 1 1.9-1.3h12.4a1.2 1.2 0 0 1 1.1 1.6l-2.1 5.6a2 2 0 0 1-1.9 1.3H5.4A1.9 1.9 0 0 1 3.5 18Z" />
  </MenuSvg>
);

export const InfoIcon = () => (
  <MenuSvg>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5M12 8h.01" />
  </MenuSvg>
);

export const EyeIcon = () => (
  <MenuSvg>
    <path d="M2.8 12.6a1.6 1.6 0 0 1 0-1.2C4.3 7.9 7.9 5.5 12 5.5s7.7 2.4 9.2 5.9a1.6 1.6 0 0 1 0 1.2c-1.5 3.5-5.1 5.9-9.2 5.9s-7.7-2.4-9.2-5.9Z" />
    <circle cx="12" cy="12" r="3" />
  </MenuSvg>
);

export const PauseIcon = () => (
  <MenuSvg>
    <rect x="6" y="5" width="4" height="14" rx="1.2" />
    <rect x="14" y="5" width="4" height="14" rx="1.2" />
  </MenuSvg>
);

export const PlayIcon = () => (
  <MenuSvg>
    <path d="M7.5 5.6v12.8a1 1 0 0 0 1.5.9l10.2-6.4a1 1 0 0 0 0-1.8L9 4.7a1 1 0 0 0-1.5.9Z" />
  </MenuSvg>
);

export const RetryIcon = () => (
  <MenuSvg>
    <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
    <path d="M19.5 4.5v4h-4" />
  </MenuSvg>
);

export const DuplicateIcon = () => (
  <MenuSvg>
    <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
    <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
  </MenuSvg>
);

export const CopyIcon = () => (
  <MenuSvg>
    <rect x="8" y="3.5" width="12" height="13" rx="2.5" />
    <path d="M16 16.5v1.5a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 4 18V9.5A2.5 2.5 0 0 1 6.5 7H8" />
  </MenuSvg>
);

export const LinkIcon = () => (
  <MenuSvg>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </MenuSvg>
);

export const TrashIcon = () => (
  <MenuSvg>
    <path d="M4.5 6.5h15M9.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v1.5" />
    <path d="M6.5 6.5l.8 12.1a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-12.1" />
  </MenuSvg>
);

/* ---------- The window ---------- */
