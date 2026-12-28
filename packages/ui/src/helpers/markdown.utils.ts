export type MarkdownInline =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "strong"; readonly text: string }
  | { readonly type: "em"; readonly text: string }
  | { readonly type: "code"; readonly text: string }
  | { readonly type: "link"; readonly text: string; readonly href: string };

const HEADING_LEVEL_TWO = 2;
const HEADING_LEVEL_THREE = 3;
type HeadingLevel = 1 | typeof HEADING_LEVEL_TWO | typeof HEADING_LEVEL_THREE;

export type MarkdownBlock =
  | {
      readonly type: "heading";
      readonly level: HeadingLevel;
      readonly children: readonly MarkdownInline[];
    }
  | { readonly type: "paragraph"; readonly children: readonly MarkdownInline[] }
  | { readonly type: "unordered-list"; readonly items: readonly (readonly MarkdownInline[])[] }
  | { readonly type: "ordered-list"; readonly items: readonly (readonly MarkdownInline[])[] }
  | { readonly type: "blockquote"; readonly children: readonly MarkdownInline[] }
  | { readonly type: "hr" };

const HEADING_PATTERN = /^(#{1,3})\s+(.*)$/;
const HR_PATTERN = /^(-{3,}|\*{3,})$/;
const BLOCKQUOTE_PATTERN = /^>\s?(.*)$/;
const UNORDERED_ITEM_PATTERN = /^[-*]\s+(.*)$/;
const ORDERED_ITEM_PATTERN = /^\d+\.\s+(.*)$/;
const INLINE_TOKEN_PATTERN =
  /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^\s()]+(?:\([^\s()]*\)[^\s()]*)*)\)/g;

const SAFE_LINK_PREFIXES = ["https://", "http://", "mailto:"] as const;

/** Allows only http, https, mailto and single-leading-slash relative links. */
export function isSafeMarkdownUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (trimmed === "") {
    return false;
  }
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//");
  }
  const lowered = trimmed.toLowerCase();
  return SAFE_LINK_PREFIXES.some((prefix) => lowered.startsWith(prefix));
}

function pushMatchToken(tokens: MarkdownInline[], match: RegExpExecArray): void {
  const [full, codeText, strongText, emText, linkText, linkHref] = match;
  if (codeText !== undefined) {
    tokens.push({ type: "code", text: codeText });
    return;
  }
  if (strongText !== undefined) {
    tokens.push({ type: "strong", text: strongText });
    return;
  }
  if (emText !== undefined) {
    tokens.push({ type: "em", text: emText });
    return;
  }
  if (linkText !== undefined && linkHref !== undefined && isSafeMarkdownUrl(linkHref)) {
    tokens.push({ type: "link", text: linkText, href: linkHref.trim() });
    return;
  }
  tokens.push({ type: "text", text: full });
}

/** Parses inline Markdown (code, bold, italic, safe links) into typed spans; raw HTML stays text. */
export function parseInlineMarkdown(line: string): readonly MarkdownInline[] {
  const tokens: MarkdownInline[] = [];
  const pattern = new RegExp(INLINE_TOKEN_PATTERN.source, "g");
  let lastIndex = 0;
  let match = pattern.exec(line);
  while (match !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: "text", text: line.slice(lastIndex, match.index) });
    }
    pushMatchToken(tokens, match);
    lastIndex = match.index + match[0].length;
    match = pattern.exec(line);
  }
  if (lastIndex < line.length) {
    tokens.push({ type: "text", text: line.slice(lastIndex) });
  }
  return tokens;
}

function headingLevelOf(hashes: string): HeadingLevel {
  if (hashes.length === 1) {
    return 1;
  }
  return hashes.length === HEADING_LEVEL_TWO ? HEADING_LEVEL_TWO : HEADING_LEVEL_THREE;
}

function consumeList(
  lines: readonly string[],
  startIndex: number,
  pattern: RegExp,
): { readonly items: readonly (readonly MarkdownInline[])[]; readonly nextIndex: number } {
  const items: (readonly MarkdownInline[])[] = [];
  let index = startIndex;
  while (index < lines.length) {
    const match = pattern.exec(lines[index] ?? "");
    if (match === null) {
      break;
    }
    items.push(parseInlineMarkdown(match[1] ?? ""));
    index += 1;
  }
  return { items, nextIndex: index };
}

function isBlockStart(line: string): boolean {
  const trimmed = line.trim();
  return (
    trimmed === "" ||
    HEADING_PATTERN.test(trimmed) ||
    HR_PATTERN.test(trimmed) ||
    BLOCKQUOTE_PATTERN.test(trimmed) ||
    UNORDERED_ITEM_PATTERN.test(trimmed) ||
    ORDERED_ITEM_PATTERN.test(trimmed)
  );
}

function consumeBlockquote(
  lines: readonly string[],
  startIndex: number,
): { readonly block: MarkdownBlock; readonly nextIndex: number } {
  const quoteLines: string[] = [];
  let index = startIndex;
  while (index < lines.length) {
    const match = BLOCKQUOTE_PATTERN.exec((lines[index] ?? "").trim());
    if (match === null) {
      break;
    }
    quoteLines.push(match[1] ?? "");
    index += 1;
  }
  return {
    block: { type: "blockquote", children: parseInlineMarkdown(quoteLines.join(" ")) },
    nextIndex: index,
  };
}

function consumeParagraph(
  lines: readonly string[],
  startIndex: number,
): { readonly block: MarkdownBlock; readonly nextIndex: number } {
  const textLines: string[] = [(lines[startIndex] ?? "").trim()];
  let index = startIndex + 1;
  while (index < lines.length && !isBlockStart(lines[index] ?? "")) {
    textLines.push((lines[index] ?? "").trim());
    index += 1;
  }
  return {
    block: { type: "paragraph", children: parseInlineMarkdown(textLines.join(" ")) },
    nextIndex: index,
  };
}

function consumeNextBlock(
  lines: readonly string[],
  startIndex: number,
): { readonly block: MarkdownBlock; readonly nextIndex: number } {
  const trimmed = (lines[startIndex] ?? "").trim();
  if (HR_PATTERN.test(trimmed)) {
    return { block: { type: "hr" }, nextIndex: startIndex + 1 };
  }
  const headingMatch = HEADING_PATTERN.exec(trimmed);
  if (headingMatch !== null) {
    return {
      block: {
        type: "heading",
        level: headingLevelOf(headingMatch[1] ?? "#"),
        children: parseInlineMarkdown(headingMatch[2] ?? ""),
      },
      nextIndex: startIndex + 1,
    };
  }
  if (BLOCKQUOTE_PATTERN.test(trimmed)) {
    return consumeBlockquote(lines, startIndex);
  }
  const trimmedLines = lines.map((line) => line.trim());
  if (UNORDERED_ITEM_PATTERN.test(trimmed)) {
    const consumed = consumeList(trimmedLines, startIndex, UNORDERED_ITEM_PATTERN);
    return {
      block: { type: "unordered-list", items: consumed.items },
      nextIndex: consumed.nextIndex,
    };
  }
  if (ORDERED_ITEM_PATTERN.test(trimmed)) {
    const consumed = consumeList(trimmedLines, startIndex, ORDERED_ITEM_PATTERN);
    return {
      block: { type: "ordered-list", items: consumed.items },
      nextIndex: consumed.nextIndex,
    };
  }
  return consumeParagraph(lines, startIndex);
}

/** Parses Markdown into a safe block AST with no HTML passthrough. */
export function parseMarkdown(source: string): readonly MarkdownBlock[] {
  const lines = source.replaceAll("\r\n", "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    if ((lines[index] ?? "").trim() === "") {
      index += 1;
      continue;
    }
    const consumed = consumeNextBlock(lines, index);
    blocks.push(consumed.block);
    index = consumed.nextIndex;
  }

  return blocks;
}
