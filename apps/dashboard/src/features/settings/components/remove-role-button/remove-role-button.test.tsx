import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { ActionResult } from "@core/errors/app-error";

import { RemoveRoleButton } from "./remove-role-button";

const CHANGE = { staffId: "s1", role: "super_admin", departmentId: null } as const;
const LAST_SUPER_ADMIN_MESSAGE =
  "You cannot remove or deactivate the last super admin. Make someone else a super admin first.";

function renderButton(result: ActionResult) {
  const revokeRole = vi.fn().mockResolvedValue(result);
  render(
    <RemoveRoleButton
      change={CHANGE}
      accessibleName="Remove Super admin from Demo Admin"
      revokeRole={revokeRole}
    />,
  );
  return { revokeRole };
}

describe("RemoveRoleButton", () => {
  it("should revoke the role when pressed", async () => {
    const { revokeRole } = renderButton({ ok: true, data: undefined });

    await userEvent.click(
      screen.getByRole("button", { name: "Remove Super admin from Demo Admin" }),
    );

    expect(revokeRole).toHaveBeenCalledWith(CHANGE);
    expect(screen.queryByText(LAST_SUPER_ADMIN_MESSAGE)).not.toBeInTheDocument();
  });

  it("should explain why the last super admin cannot lose the role", async () => {
    renderButton({
      ok: false,
      error: { code: "staff_last_super_admin", message: LAST_SUPER_ADMIN_MESSAGE },
    });

    await userEvent.click(screen.getByRole("button", { name: /Remove Super admin/ }));

    expect(await screen.findByText(LAST_SUPER_ADMIN_MESSAGE)).toBeInTheDocument();
  });
});
