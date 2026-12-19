import { Fragment } from "react";

import { CONTENT_COPY } from "@core/copy/content.copy";
import { parseMarkdown, type MarkdownBlock, type MarkdownInline } from "@helpers/markdown.utils";

type MarkdownPreviewProps = {
  source: string;
};

function renderInline(tokens: readonly MarkdownInline[], keyPrefix: string) {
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
            className="underline text-link"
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

function renderBlock(block: MarkdownBlock, index: number) {
  const key = `block-${String(index)}`;
  switch (block.type) {
    case "heading": {
      if (block.level === 1) {
        return (
          <h2 key={key} className="text-xl font-semibold text-primary">
            {renderInline(block.children, key)}
          </h2>
        );
      }
      if (block.level === 2) {
        return (
          <h3 key={key} className="text-lg font-semibold text-primary">
            {renderInline(block.children, key)}
          </h3>
        );
      }
      return (
        <h4 key={key} className="text-base font-semibold text-primary">
          {renderInline(block.children, key)}
        </h4>
      );
    }
    case "paragraph":
      return (
        <p key={key} className="leading-relaxed text-foreground">
          {renderInline(block.children, key)}
        </p>
      );
    case "unordered-list":
      return (
        <ul key={key} className="list-disc pl-6 space-y-1 text-foreground">
          {block.items.map((item, itemIndex) => (
            <li key={`${key}-li-${String(itemIndex)}`}>
              {renderInline(item, `${key}-li-${String(itemIndex)}`)}
            </li>
          ))}
        </ul>
      );
    case "ordered-list":
      return (
        <ol key={key} className="list-decimal pl-6 space-y-1 text-foreground">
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
          className="border-l-4 border-border pl-4 italic text-muted-foreground"
        >
          {renderInline(block.children, key)}
        </blockquote>
      );
    case "hr":
      return <hr key={key} className="border-border" />;
  }
}

/** Renders Markdown safely through React elements, never dangerouslySetInnerHTML. */
export function MarkdownPreview({ source }: MarkdownPreviewProps) {
  const blocks = parseMarkdown(source);
  if (blocks.length === 0) {
    return <p className="text-sm text-muted-foreground">{CONTENT_COPY.editor.previewEmpty}</p>;
  }
  return <div className="flex flex-col gap-3">{blocks.map(renderBlock)}</div>;
}
