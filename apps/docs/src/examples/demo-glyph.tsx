export function DemoGlyph({ name }: { name: string }) {
  switch (name) {
    case "Claude":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 1.5v13M1.5 8h13M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2"
            stroke="#d97757"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </svg>
      );
    case "OpenAI":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="5.4" stroke="currentColor" strokeWidth="1.35" />
          <circle cx="8" cy="8" r="2.1" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case "Gemini":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 1.5c.6 3.7 2.8 5.9 6.5 6.5-3.7.6-5.9 2.8-6.5 6.5-.6-3.7-2.8-5.9-6.5-6.5 3.7-.6 5.9-2.8 6.5-6.5Z"
            fill="#4285f4"
          />
        </svg>
      );
    case "GitHub":
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M8 1.6a6.4 6.4 0 0 0-2.02 12.47c.32.06.44-.14.44-.31v-1.1c-1.79.39-2.16-.86-2.16-.86-.29-.74-.72-.94-.72-.94-.59-.4.04-.39.04-.39.65.05 1 .67 1 .67.58 1 1.52.71 1.89.54.06-.42.23-.71.41-.87-1.43-.16-2.93-.71-2.93-3.17 0-.7.25-1.28.66-1.73-.07-.16-.29-.81.06-1.69 0 0 .54-.17 1.77.66a6.1 6.1 0 0 1 3.22 0c1.23-.83 1.77-.66 1.77-.66.35.88.13 1.53.06 1.69.41.45.66 1.03.66 1.73 0 2.47-1.5 3.01-2.94 3.17.23.2.44.59.44 1.19v1.77c0 .17.12.37.44.31A6.4 6.4 0 0 0 8 1.6Z"
          />
        </svg>
      );
    case "Linear":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="5.5" stroke="#5e6ad2" strokeWidth="1.4" />
          <path
            d="M4.2 10.2l5.6-5.6M6 12l5.8-5.8"
            stroke="#5e6ad2"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </svg>
      );
    case "Slack":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M5.5 2.5v11M10.5 2.5v11M2.5 5.5h11M2.5 10.5h11"
            stroke="#e01e5a"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "Stripe":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M7.6 5.4c0-.6.5-.9 1.3-.9 1.1 0 2.5.4 3.5 1V2.6c-1.1-.4-2.3-.7-3.5-.7-2.8 0-4.7 1.5-4.7 3.9 0 3.8 5.2 3.2 5.2 4.8 0 .7-.6 1-1.5 1-1.3 0-2.9-.5-4.1-1.2v2.9c1.3.6 2.8.9 4.1.9 2.9 0 4.9-1.4 4.9-3.9 0-4.1-5.2-3.4-5.2-4.9Z"
            fill="#635bff"
          />
        </svg>
      );
    case "Vercel":
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M8 2.6 14 13H2L8 2.6Z" />
        </svg>
      );
    case "Chrome":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="5.5" stroke="#3b82f6" strokeWidth="1.4" />
          <circle cx="8" cy="8" r="2.2" fill="#3b82f6" />
        </svg>
      );
    case "Gmail":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="2" y="3.5" width="12" height="9" rx="1.6" stroke="#ea4335" strokeWidth="1.4" />
          <path
            d="M2.6 4.6 8 8.6l5.4-4"
            stroke="#ea4335"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "Intercom":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="12" height="12" rx="3" fill="#286efa" />
          <path
            d="M5 5.5v3.5M7 4.8v4.4M9 4.8v4.4M11 5.5v3.5M5 11.2c1.8 1 4.2 1 6 0"
            stroke="#fff"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "Calendar":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect
            x="2.2"
            y="3.2"
            width="11.6"
            height="10.4"
            rx="1.8"
            stroke="#3b82f6"
            strokeWidth="1.35"
          />
          <path
            d="M5.2 2v2.4M10.8 2v2.4M2.4 6.5h11.2"
            stroke="#3b82f6"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </svg>
      );
    case "Excel":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect
            x="2.4"
            y="2.4"
            width="11.2"
            height="11.2"
            rx="2"
            stroke="#16a34a"
            strokeWidth="1.35"
          />
          <path
            d="M5.5 5.5l5 5M10.5 5.5l-5 5"
            stroke="#16a34a"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );
    case "Folder":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M2.4 4.4a1.2 1.2 0 0 1 1.2-1.2h3l1.3 1.4h4.5a1.2 1.2 0 0 1 1.2 1.2v6.2a1.2 1.2 0 0 1-1.2 1.2H3.6a1.2 1.2 0 0 1-1.2-1.2V4.4Z"
            stroke="#f59e0b"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "Card":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect
            x="2"
            y="3.8"
            width="12"
            height="8.4"
            rx="1.6"
            stroke="#6366f1"
            strokeWidth="1.35"
          />
          <path
            d="M2.2 6.8h11.6M4.8 9.8h2.4"
            stroke="#6366f1"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </svg>
      );
    case "Key":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="5.6" cy="8" r="2.6" stroke="#f59e0b" strokeWidth="1.4" />
          <path
            d="M8.2 8h5.4M11.6 8v2.2M13.6 8v1.6"
            stroke="#f59e0b"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );
    case "Orders":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M3.5 3h9a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM5.5 6.2h5M5.5 9.2h3.4"
            stroke="#0ea5e9"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </svg>
      );
    case "Terminal":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M3 5l3.5 3L3 11M8 11h5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "Notion":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect
            x="2.4"
            y="2.2"
            width="11.2"
            height="11.6"
            rx="1.8"
            stroke="currentColor"
            strokeWidth="1.35"
          />
          <path
            d="M5.5 11V5l5 6V5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "HubSpot":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8.2" r="2.2" stroke="#ff7a59" strokeWidth="1.45" />
          <path
            d="M8 3.2v2.8M11.6 6.2l-1.9 1.1M4.6 10.6l1.7-1.1M11.2 11.4l-1.5-1.5"
            stroke="#ff7a59"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <circle cx="8" cy="2.7" r="1.1" fill="#ff7a59" />
          <circle cx="12.2" cy="5.8" r="1.1" fill="#ff7a59" />
          <circle cx="4.1" cy="11" r="1.1" fill="#ff7a59" />
        </svg>
      );
    case "Database":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <ellipse cx="8" cy="4.2" rx="4.5" ry="1.8" stroke="#10b981" strokeWidth="1.35" />
          <path
            d="M3.5 4.2v7.6c0 1 2 1.8 4.5 1.8s4.5-.8 4.5-1.8V4.2"
            stroke="#10b981"
            strokeWidth="1.35"
          />
          <path d="M3.5 8c0 1 2 1.8 4.5 1.8s4.5-.8 4.5-1.8" stroke="#10b981" strokeWidth="1.3" />
        </svg>
      );
    case "Search":
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="7.2" cy="7.2" r="4.1" stroke="#3b82f6" strokeWidth="1.45" />
          <path d="m10.4 10.4 3 3" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 2.2c.5 3.1 2.2 4.8 5.3 5.3-3.1.5-4.8 2.2-5.3 5.3-.5-3.1-2.2-4.8-5.3-5.3 3.1-.5 4.8-2.2 5.3-5.3Z"
            fill="currentColor"
          />
        </svg>
      );
  }
}
