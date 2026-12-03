import { ActiveDepartmentsDocument, StaffDirectoryDocument } from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { logger } from "@config/logger";
import { runQuery } from "@config/graphql-client";
import { DEPARTMENT_OPTIONS_PAGE_SIZE, STAFF_DIRECTORY_PAGE_SIZE } from "@core/data/staff.data";
import type { AppError, Result } from "@core/errors/app-error";
import type { DepartmentOption, StaffManagementData, StaffMember } from "@core/types/staff.types";
import { toStaffMember } from "@helpers/staff.utils";

/** Every staff account with roles and status. Email and last sign in are visible to a super admin only. */
export async function fetchStaffDirectory(client: Client): Promise<Result<readonly StaffMember[]>> {
  const result = await runQuery({
    client,
    document: StaffDirectoryDocument,
    variables: { first: STAFF_DIRECTORY_PAGE_SIZE },
  });
  if (!result.ok) {
    return result;
  }
  return {
    ok: true,
    data: result.data.staffCollection.edges.map(({ node }) => toStaffMember(node)),
  };
}

/** Departments that are not archived, for choosing what a department head leads. */
export async function fetchActiveDepartments(
  client: Client,
): Promise<Result<readonly DepartmentOption[]>> {
  const result = await runQuery({
    client,
    document: ActiveDepartmentsDocument,
    variables: { first: DEPARTMENT_OPTIONS_PAGE_SIZE },
  });
  if (!result.ok) {
    return result;
  }
  return {
    ok: true,
    data: result.data.departmentsCollection.edges.map(({ node }) => ({
      id: node.id,
      name: node.name,
    })),
  };
}

function logLoadFailure(error: AppError): void {
  logger.error("Could not load staff management", {
    code: error.code,
    detail: error.technicalDetail,
  });
}

/** Reads what /settings/staff needs, in parallel. Either read failing fails the page. */
export async function loadStaffManagement(client: Client): Promise<Result<StaffManagementData>> {
  const [staffResult, departmentsResult] = await Promise.all([
    fetchStaffDirectory(client),
    fetchActiveDepartments(client),
  ]);
  if (!staffResult.ok) {
    logLoadFailure(staffResult.error);
    return staffResult;
  }
  if (!departmentsResult.ok) {
    logLoadFailure(departmentsResult.error);
    return departmentsResult;
  }
  return {
    ok: true,
    data: { staffMembers: staffResult.data, departments: departmentsResult.data },
  };
}
