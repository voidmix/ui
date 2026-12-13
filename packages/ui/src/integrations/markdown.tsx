import ReactMarkdown from "react-markdown";
import { cn } from "../lib/utils";
export function Markdown({
  children,
  className,
  images = false,
}: {
  children: string;
  className?: string;
  images?: boolean;
}) {
  return (
    <div
      className={cn(
        "space-y-3 text-sm leading-relaxed wrap-anywhere [&_h1]:text-xl [&_h2]:text-lg [&_h3]:text-base [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-medium [&_ol]:list-decimal [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:ps-5 [&_pre]:overflow-auto [&_pre]:rounded-control [&_pre]:bg-muted [&_pre]:p-3 [&_a]:underline [&_img]:max-w-full",
        className,
      )}
    >
      <ReactMarkdown
        skipHtml
        components={images ? undefined : { img: ({ alt }) => <span>{alt}</span> }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
