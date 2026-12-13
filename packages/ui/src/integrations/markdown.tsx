"use client";
import ReactMarkdown, { type Options } from "react-markdown";
import { memo, useDeferredValue } from "react";
import { cn } from "../lib/utils";

export type MarkdownProps = Pick<
  Options,
  "components" | "remarkPlugins" | "urlTransform" | "allowedElements" | "disallowedElements"
> & {
  children: string;
  className?: string;
  images?: boolean;
  links?: "allow" | "text";
  unstyled?: boolean;
};
export const Markdown = memo(function Markdown({
  children,
  className,
  images = false,
  links = "allow",
  components,
  unstyled,
  ...options
}: MarkdownProps) {
  return (
    <div
      className={cn(
        !unstyled &&
          "space-y-3 text-sm leading-relaxed wrap-anywhere [&_h1]:text-xl [&_h2]:text-lg [&_h3]:text-base [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-medium [&_ol]:list-decimal [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:ps-5 [&_pre]:overflow-auto [&_pre]:rounded-control [&_pre]:bg-muted [&_pre]:p-3 [&_a]:underline [&_img]:max-w-full [&_table]:block [&_table]:overflow-auto",
        className,
      )}
    >
      <ReactMarkdown
        {...options}
        skipHtml
        components={{
          ...components,
          ...(!images && { img: ({ alt }) => <span>{alt}</span> }),
          ...(links === "text" && {
            a: ({ children, href }) => (
              <span>
                {children}
                {href && children !== href ? " (" + href + ")" : null}
              </span>
            ),
          }),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
});
export function StreamingMarkdown({ children, ...props }: MarkdownProps) {
  const text = useDeferredValue(children);
  return <Markdown {...props}>{text}</Markdown>;
}
