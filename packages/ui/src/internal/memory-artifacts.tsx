import type { MemoryArtifact } from "../components/memory-graph";
import type { ReactNode } from "react";

const EXT: Record<string, NonNullable<MemoryArtifact["kind"]>> = {
  xls: "sheet",
  xlsx: "sheet",
  numbers: "sheet",
  csv: "csv",
  doc: "doc",
  docx: "doc",
  pages: "doc",
  txt: "doc",
  md: "md",
  mdx: "md",
  pdf: "pdf",
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  webp: "image",
  svg: "image",
  fig: "design",
  ics: "calendar",
  eml: "mail",
  js: "code",
  ts: "code",
  tsx: "code",
  py: "code",
  json: "code",
};
export const kindOf = (a: MemoryArtifact): NonNullable<MemoryArtifact["kind"]> =>
  a.kind ??
  (/^https?:|\.(com|app|io|dev|org)(\/|$)/i.test(a.name)
    ? "link"
    : (EXT[a.name.split(".").pop()?.toLowerCase() ?? ""] ?? "file"));
export const LABEL: Record<NonNullable<MemoryArtifact["kind"]>, string> = {
  sheet: "Excel",
  csv: "Google Sheets",
  doc: "Word",
  md: "Markdown",
  pdf: "PDF",
  image: "Image",
  design: "Figma",
  calendar: "Google Calendar",
  mail: "Gmail",
  chat: "Chat",
  link: "Link",
  folder: "Folder",
  code: "Code",
  file: "File",
};

const B1 = "#00A1FF";
const B2 = "#3CC7FF";
export const LOGOS: Record<NonNullable<MemoryArtifact["kind"]>, ReactNode> = {
  sheet: (
    <svg className="block flex-none" viewBox="0 0 32 32">
      <path
        d="M19.581 15.35 8.512 13.4v14.409A1.192 1.192 0 0 0 9.705 29h19.1A1.192 1.192 0 0 0 30 27.809V22.5Z"
        fill="#185C37"
      />
      <path
        d="M19.581 3H9.705A1.192 1.192 0 0 0 8.512 4.191V9.5L19.581 16l5.861 1.95L30 16V9.5Z"
        fill="#21A366"
      />
      <path d="M8.512 9.5h11.069V16H8.512Z" fill="#107C41" />
      <path d="M28.806 3h-9.225v6.5H30V4.191A1.192 1.192 0 0 0 28.806 3Z" fill="#33C481" />
      <path d="M19.581 16H30v6.5H19.581Z" fill="#107C41" />
      <rect x="2" y="8" width="16" height="16" rx="1.19" fill="#107C41" />
      <path
        d="m5.9 20.4 3.27-5.07-3-5.04h2.4l1.64 3.2c.15.3.25.53.3.68h.02c.1-.24.22-.46.34-.7l1.75-3.18h2.21l-3.07 5.01 3.15 5.1h-2.36l-1.89-3.54a2.86 2.86 0 0 1-.22-.47h-.03a2.2 2.2 0 0 1-.22.46l-1.95 3.55Z"
        fill="#fff"
      />
    </svg>
  ),
  csv: (
    <svg className="block flex-none" viewBox="0 0 24 24">
      <path
        d="M14.5 2H6.2A2.2 2.2 0 0 0 4 4.2v15.6A2.2 2.2 0 0 0 6.2 22h11.6a2.2 2.2 0 0 0 2.2-2.2V7.5z"
        fill="#0F9D58"
      />
      <path d="M14.5 2v3.8a1.7 1.7 0 0 0 1.7 1.7H20z" fill="#87CEAC" />
      <path d="M7.5 10.5h9v8h-9z" fill="#fff" />
      <path d="M11.4 10.5h1.2v8h-1.2zM7.5 13.1h9v1.1h-9zM7.5 15.8h9v1.1h-9z" fill="#0F9D58" />
    </svg>
  ),
  doc: (
    <svg className="block flex-none" viewBox="0 0 32 32">
      <path
        d="M28.806 3H9.705A1.192 1.192 0 0 0 8.512 4.191V9.5L19.581 12.75 30 9.5V4.191A1.192 1.192 0 0 0 28.806 3Z"
        fill="#41A5EE"
      />
      <path d="M30 9.5H8.512V16l11.069 1.95L30 16Z" fill="#2B7CD3" />
      <path d="M8.512 16v6.5l10.418 1.3L30 22.5V16Z" fill="#185ABD" />
      <path
        d="M9.705 29h19.1A1.192 1.192 0 0 0 30 27.809V22.5H8.512v5.309A1.192 1.192 0 0 0 9.705 29Z"
        fill="#103F91"
      />
      <rect x="2" y="8" width="16" height="16" rx="1.19" fill="#185ABD" />
      <path
        d="M7.05 19.1c.04.27.06.5.07.7h.03c.02-.19.05-.42.1-.69l.11-.6 1.24-5.33h1.6l1.29 5.25c.07.31.13.62.16.94h.03c.03-.31.07-.61.12-.91l1.03-5.28h1.46l-1.8 7.64h-1.71l-1.23-5.07a7.6 7.6 0 0 1-.12-.62 5.6 5.6 0 0 1-.06-.4h-.02l-.08.44c-.03.17-.07.36-.11.56l-1.15 5.09H6.39l-1.84-7.64h1.5l1.13 5.35c.03.11.05.25.07.42Z"
        fill="#fff"
      />
    </svg>
  ),
  md: (
    <svg className="block flex-none text-foreground" viewBox="0 0 24 24">
      <rect
        x="2.6"
        y="6.1"
        width="18.8"
        height="11.8"
        rx="2.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path
        d="M5.6 15V9h1.7l1.6 2.1L10.5 9h1.7v6h-1.7v-3.5l-1.6 2.1-1.6-2.1V15zm10.6 0-2.7-3.1h1.7V9h2v2.9h1.7z"
        fill="currentColor"
      />
    </svg>
  ),
  pdf: (
    <svg className="block flex-none" viewBox="0 0 24 24">
      <rect x="2" y="2" width="20" height="20" rx="5" fill="#B30B00" />
      <path
        d="M17.6 14.05c-.62-.63-2.3-.37-2.7-.32-.6-.57-1-1.27-1.15-1.52.21-.62.36-1.24.37-1.9 0-.57-.23-1.19-.87-1.19-.23 0-.45.14-.57.33-.28.48-.17 1.45.27 2.45a15.7 15.7 0 0 1-1.03 2.58c-.95.37-2.95 1.29-3.14 2.3-.06.3.04.6.27.79.23.18.5.25.78.25 1.13 0 2.26-1.55 3.03-2.89.65-.21 1.67-.52 2.69-.7 1.2 1.06 2.25 1.23 2.79 1.23.73 0 1-.32 1.08-.53.15-.37.03-.78-.1-.88Zm-.75.52c-.04.22-.26.37-.6.37-.08 0-.17-.01-.26-.04-.61-.15-1.18-.45-1.67-.85.41-.06 1.34-.15 2.01 0 .26.07.53.23.52.52Zm-4.22-5.13c.04-.07.12-.11.2-.11.21 0 .25.25.25.46-.02.48-.11.95-.27 1.41-.35-.92-.28-1.56-.18-1.76Zm-.04 4.39c.25-.48.6-1.37.73-1.74.28.47.75 1.02 1 1.27 0 .02-.98.21-1.73.47Zm-1.84 1.24c-.72 1.18-1.46 1.93-1.86 1.93a.38.38 0 0 1-.21-.06.32.32 0 0 1-.12-.28c.05-.43.88-1.05 2.19-1.59Z"
        fill="#fff"
      />
    </svg>
  ),
  design: (
    <svg className="block flex-none" viewBox="0 0 38 57">
      <path d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0Z" fill="#1ABCFE" />
      <path d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0Z" fill="#0ACF83" />
      <path d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19Z" fill="#FF7262" />
      <path d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5Z" fill="#F24E1E" />
      <path d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5Z" fill="#A259FF" />
    </svg>
  ),
  calendar: (
    <svg className="block flex-none" viewBox="0 0 200 200">
      <g transform="translate(3.75 3.75)">
        <path
          fill="#FFFFFF"
          d="M148.882 43.618l-47.368-5.263-57.895 5.263-5.264 52.632 5.263 52.632 52.632 6.579 52.632-6.579 5.263-53.947z"
        />
        <path
          fill="#1A73E8"
          d="M65.211 125.276c-3.934-2.658-6.658-6.539-8.145-11.671l9.132-3.763c.829 3.158 2.276 5.605 4.342 7.342 2.053 1.737 4.553 2.592 7.474 2.592 2.987 0 5.553-.908 7.697-2.724s3.224-4.132 3.224-6.934c0-2.868-1.132-5.211-3.395-7.026s-5.105-2.724-8.5-2.724h-5.276v-9.039H76.5c2.921 0 5.382-.789 7.382-2.368 2-1.579 3-3.737 3-6.487 0-2.447-.895-4.395-2.684-5.855s-4.053-2.197-6.803-2.197c-2.684 0-4.816.711-6.395 2.145s-2.724 3.197-3.447 5.276l-9.039-3.763c1.197-3.395 3.395-6.395 6.618-8.987 3.224-2.592 7.342-3.895 12.342-3.895 3.697 0 7.026.711 9.974 2.145 2.947 1.434 5.263 3.421 6.934 5.947 1.671 2.539 2.5 5.382 2.5 8.539 0 3.224-.776 5.947-2.329 8.184-1.553 2.237-3.461 3.947-5.724 5.145v.539c2.987 1.25 5.421 3.158 7.342 5.724 1.908 2.566 2.868 5.632 2.868 9.211s-.908 6.776-2.724 9.579c-1.816 2.803-4.329 5.013-7.513 6.618-3.197 1.605-6.789 2.421-10.776 2.421-4.618.013-8.881-1.316-12.815-3.974z"
        />
        <path
          fill="#1A73E8"
          d="M121.25 79.961l-9.974 7.25-5.013-7.605 17.987-12.974h6.895v61.197h-9.895z"
        />
        <path
          fill="#EA4335"
          d="M148.882 196.25l47.368-47.368-23.684-10.526-23.684 10.526-10.526 23.684z"
        />
        <path fill="#34A853" d="M33.092 172.566l10.526 23.684h105.263v-47.368H43.618z" />
        <path
          fill="#4285F4"
          d="M11.974-3.75C3.25-3.75-3.75 3.25-3.75 11.974v136.908l23.684 10.526 23.684-10.526V43.618h105.263l10.526-23.684L148.882-3.75z"
        />
        <path
          fill="#188038"
          d="M-3.75 148.882v31.579c0 8.724 7.066 15.789 15.789 15.789h31.579v-47.368z"
        />
        <path fill="#FBBC04" d="M148.882 43.618v105.263h47.368V43.618l-23.684-10.526z" />
        <path
          fill="#1967D2"
          d="M196.25 43.618V11.974c0-8.724-7.066-15.789-15.789-15.789h-31.579v47.368z"
        />
      </g>
    </svg>
  ),
  mail: (
    <svg className="block flex-none" viewBox="52 42 88 66">
      <path fill="#4285F4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6" />
      <path fill="#34A853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15" />
      <path fill="#FBBC04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2" />
      <path fill="#EA4335" d="M72 74V48l24 18 24-18v26L96 92" />
      <path fill="#C5221F" d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2" />
    </svg>
  ),
  chat: (
    <svg className="block flex-none" viewBox="0 0 24 24">
      <path
        d="M9 3.5h9A3 3 0 0 1 21 6.5v6a3 3 0 0 1-3 3h-.5V18l-3-2.5H9a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3Z"
        fill={B1}
      />
      <path
        d="M3 9.5a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5.5a3 3 0 0 1-3 3H9.2L5.5 21v-3H6a3 3 0 0 1-3-3z"
        fill={B2}
      />
    </svg>
  ),
  link: (
    <svg
      className="block flex-none"
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth="2.6"
      strokeLinecap="round"
    >
      <path d="M10.5 13.5a4 4 0 0 0 5.66 0l3.2-3.2a4 4 0 0 0-5.66-5.66l-1.1 1.1" stroke={B1} />
      <path d="M13.5 10.5a4 4 0 0 0-5.66 0l-3.2 3.2a4 4 0 0 0 5.66 5.66l1.1-1.1" stroke={B2} />
    </svg>
  ),
  image: (
    <svg className="block flex-none" viewBox="0 0 24 24">
      <rect x="3" y="4" width="18" height="16" rx="3" fill={B2} />
      <path
        d="M3 16.5 8.2 11a1.5 1.5 0 0 1 2.2 0l3.1 3.3 1.6-1.6a1.5 1.5 0 0 1 2.1 0L21 16.5V17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"
        fill={B1}
      />
      <circle cx="15.5" cy="8.5" r="1.8" fill="#fff" />
    </svg>
  ),
  folder: (
    <svg className="block flex-none" viewBox="0 0 67 67" fill="none">
      <path
        d="M11.17 15.35v15.36h44.67v-6.98c0-3.86-3.13-6.98-6.98-6.98H33.5l-3.93-5.89a5.58 5.58 0 0 0-4.64-2.49h-6.78c-3.86 0-6.98 3.13-6.98 6.98Z"
        fill={B1}
      />
      <path
        d="M33.5 16.75l-3.93-5.89a5.58 5.58 0 0 0-4.64-2.49h-6.78c-3.86 0-6.98 3.13-6.98 6.98v15.36h44.67v-6.98c0-3.86-3.13-6.98-6.98-6.98H33.5Zm0 0h-9.77"
        stroke={B1}
        strokeWidth="4.19"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.59 42.38c-1.05-5.26-1.57-7.89-.08-9.67l.31-.34c1.66-1.66 4.59-1.66 10.45-1.66h32.46c5.86 0 8.79 0 10.45 1.66l.31.34c1.49 1.78.97 4.41-.08 9.67-1.51 7.56-2.26 11.34-5.1 13.66l-.6.46c-3.01 2.13-7.23 2.13-15.66 2.13h-11.1c-8.43 0-12.64 0-15.66-2.13l-.6-.46c-2.84-2.32-3.6-6.1-5.1-13.66Z"
        fill={B2}
        stroke={B2}
        strokeWidth="4.19"
      />
    </svg>
  ),
  code: (
    <svg className="block flex-none" viewBox="0 0 24 24">
      <rect x="3" y="4" width="18" height="16" rx="3" fill={B2} />
      <path
        d="m9.5 9.5-2.5 2.5 2.5 2.5M14.5 9.5l2.5 2.5-2.5 2.5"
        fill="none"
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  file: (
    <svg className="block flex-none" viewBox="0 0 24 24">
      <path
        d="M14.5 2H6.2A2.2 2.2 0 0 0 4 4.2v15.6A2.2 2.2 0 0 0 6.2 22h11.6a2.2 2.2 0 0 0 2.2-2.2V7.5z"
        fill={B2}
      />
      <path d="M14.5 2v3.8a1.7 1.7 0 0 0 1.7 1.7H20z" fill={B1} />
    </svg>
  ),
};
