import { useId } from "react";

export const SlackLogo = () => (
  <svg viewBox="0 0 49.883 49.877" fill="none" aria-hidden="true">
    <g transform="translate(0 0)">
      <path
        d="M18.35 10.48C15.47 10.48 13.12 8.12 13.12 5.24C13.12 2.36 15.47 0 18.35 0C21.24 0 23.59 2.36 23.59 5.24V10.48H18.35Z"
        fill="#36C5F0"
      />
      <path
        d="M18.36 13.12C21.24 13.12 23.6 15.48 23.6 18.36C23.6 21.24 21.24 23.6 18.36 23.6H5.24C2.36 23.6 0 21.24 0 18.36C0 15.48 2.36 13.12 5.24 13.12H18.36Z"
        fill="#36C5F0"
      />
    </g>
    <g transform="translate(26.28 0)">
      <path
        d="M13.12 18.36C13.12 15.48 15.48 13.12 18.36 13.12C21.25 13.12 23.6 15.48 23.6 18.36C23.6 21.24 21.25 23.6 18.36 23.6H13.12V18.36Z"
        fill="#2EB67D"
      />
      <path
        d="M10.48 18.36C10.48 21.24 8.12 23.6 5.24 23.6C2.36 23.6 0 21.24 0 18.36V5.24C0 2.36 2.36 0 5.24 0C8.12 0 10.48 2.36 10.48 5.24V18.36Z"
        fill="#2EB67D"
      />
    </g>
    <g transform="translate(0 26.28)">
      <path
        d="M10.48 5.24C10.48 8.12 8.12 10.48 5.24 10.48C2.36 10.48 0 8.12 0 5.24C0 2.36 2.36 0 5.24 0H10.48V5.24Z"
        fill="#E01E5A"
      />
      <path
        d="M13.12 5.24C13.12 2.36 15.47 0 18.35 0C21.24 0 23.59 2.36 23.59 5.24V18.36C23.59 21.24 21.24 23.6 18.35 23.6C15.47 23.6 13.12 21.24 13.12 18.36V5.24Z"
        fill="#E01E5A"
      />
    </g>
    <g transform="translate(26.28 26.28)">
      <path
        d="M5.24 13.12C8.12 13.12 10.48 15.47 10.48 18.35C10.48 21.24 8.12 23.59 5.24 23.59C2.36 23.59 0 21.24 0 18.35V13.12H5.24Z"
        fill="#ECB22E"
      />
      <path
        d="M5.24 10.48C2.36 10.48 0 8.12 0 5.24C0 2.36 2.36 0 5.24 0H18.36C21.24 0 23.6 2.36 23.6 5.24C23.6 8.12 21.24 10.48 18.36 10.48H5.24Z"
        fill="#ECB22E"
      />
    </g>
  </svg>
);

export const GmailLogo = ({
  prefix = "lg",
  x,
  y,
  width,
}: {
  prefix?: string;
  x?: number;
  y?: number;
  width?: number;
}) => {
  const id = prefix + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg
      x={x}
      y={y}
      width={width}
      height={width === undefined ? undefined : (width * 44.8722) / 56.4108}
      viewBox="0 0 56.4108 44.8722"
      fill="none"
      aria-hidden={width === undefined ? "true" : undefined}
    >
      <path
        d="M44.23 5.77H56.41V41.02C56.41 43.15 54.68 44.87 52.56 44.87H46.15C45.9 44.87 45.65 44.82 45.41 44.72C45.18 44.63 44.97 44.49 44.79 44.31C44.61 44.13 44.47 43.92 44.37 43.68C44.28 43.45 44.23 43.2 44.23 42.95V5.77Z"
        fill={`url(#${id}-0)`}
      />
      <path
        d="M12.18 5.77H0V41.02C0 43.15 1.72 44.87 3.85 44.87H10.26C10.51 44.87 10.76 44.82 10.99 44.72C11.23 44.63 11.44 44.49 11.62 44.31C11.79 44.13 11.94 43.92 12.03 43.68C12.13 43.45 12.18 43.2 12.18 42.95V5.77Z"
        fill="#FC413D"
      />
      <path
        d="M10.01 1.43C7.43 -0.74 3.59 -0.4 1.43 2.17C-0.74 4.75 -0.4 8.59 2.17 10.75L26.56 31.25C27.02 31.64 27.6 31.85 28.21 31.85C28.81 31.85 29.39 31.64 29.86 31.25L54.24 10.75C56.81 8.59 57.15 4.75 54.98 2.17C52.82 -0.4 48.98 -0.74 46.4 1.43L28.21 16.72L10.01 1.43Z"
        fill={`url(#${id}-1)`}
      />
      <defs>
        <linearGradient
          id={`${id}-0`}
          x1="50.3153"
          y1="5.76727"
          x2="50.3153"
          y2="44.8701"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#60D673" />
          <stop offset="0.17" stopColor="#42C868" />
          <stop offset="0.39" stopColor="#0EBC5F" />
          <stop offset="0.62" stopColor="#00A9BB" />
          <stop offset="0.86" stopColor="#3C90FF" />
          <stop offset="1" stopColor="#3186FF" />
        </linearGradient>
        <linearGradient
          id={`${id}-1`}
          x1="6.04194e-05"
          y1="6.45153"
          x2="56.4107"
          y2="6.45153"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0.08" stopColor="#FF63A0" />
          <stop offset="0.3" stopColor="#FC413D" />
          <stop offset="0.5" stopColor="#FC413D" />
          <stop offset="0.65" stopColor="#FC413D" />
          <stop offset="0.72" stopColor="#FC5C30" />
          <stop offset="0.86" stopColor="#FEB10C" />
          <stop offset="0.91" stopColor="#FEC700" />
          <stop offset="0.96" stopColor="#FFDB0F" />
        </linearGradient>
      </defs>
    </svg>
  );
};

export const ClickUpLogo = ({ prefix = "lg" }: { prefix?: string }) => {
  const id = prefix + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg viewBox="0 0 49.7096 59.6884" fill="none" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M0 45.9L9.16 38.82C14.06 45.17 19.23 48.17 24.95 48.17C30.66 48.17 35.74 45.27 40.37 38.92L49.71 45.81C43 54.88 34.65 59.69 24.95 59.69C15.33 59.69 6.89 54.88 0 45.9Z"
        fill={`url(#${id}-0)`}
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M24.9535 15.3301L8.62558 29.3903L1.09657 20.5914L25.0442 0L48.8105 20.5914L41.1908 29.2996L24.9535 15.3301Z"
        fill={`url(#${id}-1)`}
      />
      <defs>
        <linearGradient
          id={`${id}-0`}
          x1="0"
          y1="49.2666"
          x2="49.75"
          y2="49.2666"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#8930FD" />
          <stop offset="1" stopColor="#49CCF9" />
        </linearGradient>
        <linearGradient
          id={`${id}-1`}
          x1="1.09231"
          y1="14.6901"
          x2="48.7603"
          y2="14.6901"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FF02F0" />
          <stop offset="1" stopColor="#FFC800" />
        </linearGradient>
      </defs>
    </svg>
  );
};
