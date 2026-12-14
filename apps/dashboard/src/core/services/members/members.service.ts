import { ActiveAreasDocument, ListMembersDocument } from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { logger } from "@config/logger";
import { runQuery } from "@config/graphql-client";
import { AREA_OPTIONS_PAGE_SIZE } from "@core/data/members.data";
import { createAppError, type AppError, type Result } from "@core/errors/app-error";
import { fetchActiveDepartments } from "@core/services/staff/staff-directory.service";
import type {
  AreaOptions,
  MemberFilterOptions,
  MemberListPage,
  MemberListQuery,
} from "@core/types/members.types";
import { firstRowNumberOf, toListMembersVariables, toMemberListRow } from "@helpers/members.utils";

const MEMBER_LIST_FAILURE_LOG = "Could not load the member list";
const FILTER_OPTIONS_FAILURE_LOG = "Could not load the member list filters";

function logReadFailure(message: string, error: AppError): void {
  logger.error(message, { code: error.code, detail: error.technicalDetail });
}

/**
 * One page of the member list (MEM-04). RLS decides who appears: the database leaves out anyone the
 * signed-in roles may not read, so this never filters by role itself.
 */
export async function fetchMemberListPage(
  client: Client,
  query: MemberListQuery,
): Promise<Result<MemberListPage>> {
  const result = await runQuery({
    client,
    document: ListMembersDocument,
    variables: toListMembersVariables(query),
  });
  if (!result.ok) {
    logReadFailure(MEMBER_LIST_FAILURE_LOG, result.error);
    return result;
  }
  const connection = result.data.listMembers;
  if (connection === null) {
    // listMembers returns a connection, empty or not, for every signed-in role; null breaks the contract.
    const error = createAppError("server", "listMembers returned null");
    logReadFailure(MEMBER_LIST_FAILURE_LOG, error);
    return { ok: false, error };
  }
  const firstRowNumber = firstRowNumberOf(query);
  return {
    ok: true,
    data: {
      rows: connection.edges.map(({ node }, index) =>
        toMemberListRow(node, firstRowNumber + index),
      ),
      hasNextPage: connection.pageInfo.hasNextPage,
      endCursor: connection.pageInfo.endCursor,
    },
  };
}

/** Areas that are not archived, for the area filter: one page, flagged when more exist. */
export async function fetchActiveAreas(client: Client): Promise<Result<AreaOptions>> {
  const result = await runQuery({
    client,
    document: ActiveAreasDocument,
    variables: { first: AREA_OPTIONS_PAGE_SIZE },
  });
  if (!result.ok) {
    return result;
  }
  return {
    ok: true,
    data: {
      areas: result.data.areasCollection.edges.map(({ node }) => ({
        id: node.id,
        name: node.name,
      })),
      hasMoreAreas: result.data.areasCollection.pageInfo.hasNextPage,
    },
  };
}

/** The auxiliary (department) and area choices, read in parallel. Either read failing fails both. */
export async function loadMemberFilterOptions(
  client: Client,
): Promise<Result<MemberFilterOptions>> {
  const [departmentsResult, areasResult] = await Promise.all([
    fetchActiveDepartments(client),
    fetchActiveAreas(client),
  ]);
  if (!departmentsResult.ok) {
    logReadFailure(FILTER_OPTIONS_FAILURE_LOG, departmentsResult.error);
    return departmentsResult;
  }
  if (!areasResult.ok) {
    logReadFailure(FILTER_OPTIONS_FAILURE_LOG, areasResult.error);
    return areasResult;
  }
  return { ok: true, data: { departments: departmentsResult.data, ...areasResult.data } };
}
