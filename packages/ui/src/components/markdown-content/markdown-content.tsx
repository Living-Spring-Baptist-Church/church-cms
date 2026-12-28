import { Fragment, type ReactNode } from "react";

import { cn } from "#helpers/cn.utils";
import { parseMarkdown, type MarkdownBlock, type MarkdownInline } from "#helpers/markdown.utils";

export type MarkdownHeadingOffset = 0 | 1 | 2;

export type MarkdownContentProps = {
  source: string;
  emptyMessage?: string;
  headingLevelOffset?: MarkdownHeadingOffset;
  className?: string;
};

type HeadingTag = "h2" | "h3" | "h4" | "h5" | "h6";

const HEADING_TAGS: readonly HeadingTag[] = ["h2", "h3", "h4", "h5", "h6"];
const HEADING_CLASSES: Readonly<Record<HeadingTag, string>> = {
  h2: "text-xl font-semibold text-primary",
  h3: "text-lg font-semibold text-primary",
  h4: "text-base font-semibold text-primary",
  h5: "text-sm font-semibold text-primary",
  h6: "text-sm font-semibold text-primary",
};

function renderInline(tokens: readonly MarkdownInline[], keyPrefix: string): ReactNode {
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${String(index)}`;
    switch (token.type) {
      case "strong":
        return <strong key={key}>{token.text}</strong>;
      case "em":
        return <em key={key}>{token.text}</em>;
      case "code":
        return (
          <code key={key} className="rounded bg-secondary px-1 py-0.5 text-sm">
            {token.text}
          </code>
        );
      case "link": {
        const isExternal = !token.href.startsWith("/");
        return (
          <a
            key={key}
            href={token.href}
            rel={isExternal ? "noopener noreferrer" : undefined}
            target={isExternal ? "_blank" : undefined}
            className="text-link underline"
          >
            {token.text}
          </a>
        );
      }
      default:
        return <Fragment key={key}>{token.text}</Fragment>;
    }
  });
}

type RenderHeadingOptions = {
  readonly level: Extract<MarkdownBlock, { type: "heading" }>["level"];
  readonly children: readonly MarkdownInline[];
  readonly headingLevelOffset: MarkdownHeadingOffset;
  readonly key: string;
};

function renderHeading({
  level,
  children,
  headingLevelOffset,
  key,
}: RenderHeadingOptions): ReactNode {
  const tagIndex = Math.min(HEADING_TAGS.length - 1, level - 1 + headingLevelOffset);
  const Heading = HEADING_TAGS[tagIndex] ?? "h6";
  return (
    <Heading key={key} className={HEADING_CLASSES[Heading]}>
      {renderInline(children, key)}
    </Heading>
  );
}

function renderBlock(
  block: MarkdownBlock,
  index: number,
  headingLevelOffset: MarkdownHeadingOffset,
): ReactNode {
  const key = `block-${String(index)}`;
  switch (block.type) {
    case "heading":
      return renderHeading({
        level: block.level,
        children: block.children,
        headingLevelOffset,
        key,
      });
    case "paragraph":
      return (
        <p key={key} className="leading-relaxed text-foreground">
          {renderInline(block.children, key)}
        </p>
      );
    case "unordered-list":
      return (
        <ul key={key} className="list-disc space-y-1 pl-6 text-foreground">
          {block.items.map((item, itemIndex) => (
            <li key={`${key}-li-${String(itemIndex)}`}>
              {renderInline(item, `${key}-li-${String(itemIndex)}`)}
            </li>
          ))}
        </ul>
      );
    case "ordered-list":
      return (
        <ol key={key} className="list-decimal space-y-1 pl-6 text-foreground">
          {block.items.map((item, itemIndex) => (
            <li key={`${key}-li-${String(itemIndex)}`}>
              {renderInline(item, `${key}-li-${String(itemIndex)}`)}
            </li>
          ))}
        </ol>
      );
    case "blockquote":
      return (
        <blockquote
          key={key}
          className="border-l-4 border-border pl-4 text-muted-foreground italic"
        >
          {renderInline(block.children, key)}
        </blockquote>
      );
    case "hr":
      return <hr key={key} className="border-border" />;
  }
}

/** Renders Markdown safely through React elements, never dangerouslySetInnerHTML. */
export function MarkdownContent({
  source,
  emptyMessage,
  headingLevelOffset = 0,
  className,
}: MarkdownContentProps) {
  const blocks = parseMarkdown(source);
  if (blocks.length === 0) {
    if (emptyMessage === undefined) {
      return null;
    }
    return <p className="text-sm text-muted-foreground">{emptyMessage}</p>;
  }
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {blocks.map((block, index) => renderBlock(block, index, headingLevelOffset))}
    </div>
  );
}
