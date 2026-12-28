import { MarkdownContent } from "@lbc/ui";

import { CONTENT_COPY } from "@core/copy/content.copy";

type MarkdownPreviewProps = {
  source: string;
};

/** Renders Markdown safely through React elements, never dangerouslySetInnerHTML. */
export function MarkdownPreview({ source }: MarkdownPreviewProps) {
  return <MarkdownContent source={source} emptyMessage={CONTENT_COPY.editor.previewEmpty} />;
}
