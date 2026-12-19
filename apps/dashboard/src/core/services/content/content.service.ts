import { ContentItemByIdDocument, ContentItemsDocument } from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { logger } from "@config/logger";
import { runQuery } from "@config/graphql-client";
import { CONTENT_PAGE_SIZE } from "@core/data/content.data";
import type { AppError, Result } from "@core/errors/app-error";
import type { ContentDetail, ContentListQuery, ContentPage } from "@core/types/content.types";
import { toContentDetail, toContentItemsFilter, toContentPage } from "@helpers/content.utils";

function logReadFailure(message: string, error: AppError): void {
  logger.error(message, { code: error.code, detail: error.technicalDetail });
}

/** CNT-07 (LBC-33): one page of content items filtered by kind and status. */
export async function fetchContentPage(
  client: Client,
  query: ContentListQuery,
): Promise<Result<ContentPage>> {
  const result = await runQuery({
    client,
    document: ContentItemsDocument,
    variables: {
      first: CONTENT_PAGE_SIZE,
      after: query.after,
      filter: toContentItemsFilter(query),
    },
  });
  if (!result.ok) {
    logReadFailure("Could not load content items", result.error);
    return result;
  }
  return { ok: true, data: toContentPage(result.data.contentItemsCollection) };
}

/** CNT-07 (LBC-33): one content item by id, or null when not found or hidden by RLS. */
export async function fetchContentItemById(
  client: Client,
  itemId: string,
): Promise<Result<ContentDetail | null>> {
  const result = await runQuery({
    client,
    document: ContentItemByIdDocument,
    variables: { id: itemId },
  });
  if (!result.ok) {
    logReadFailure("Could not load the content item", result.error);
    return result;
  }
  const node = result.data.contentItemsCollection.edges.at(0)?.node;
  return { ok: true, data: node === undefined ? null : toContentDetail(node) };
}
