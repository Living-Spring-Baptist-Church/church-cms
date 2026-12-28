import { chooseSelectOption } from "@lbc/ui/testing/select-field";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { ActionResult } from "@core/errors/app-error";
import type { ChurchSettings } from "@core/types/settings.types";
import { renderWithToaster } from "@test/render-with-toaster";

import { ChurchSettingsForm } from "./church-settings-form";

const SETTINGS: ChurchSettings = {
  churchName: "Living Spring Baptist Church (Demo)",
  currency: "GHS",
  timeZone: "Africa/Accra",
  financeMode: "summary",
  logoPath: "logo-1.png",
  location: "Accra",
  updatedAt: "2026-12-16T10:00:00Z",
};
const LOGO_URL = "http://127.0.0.1:54321/storage/v1/object/public/church-logo/logo-1.png";

function renderForm(result: ActionResult = { ok: true, data: undefined }) {
  const saveSettings = vi.fn().mockResolvedValue(result);
  renderWithToaster(
    <ChurchSettingsForm settings={SETTINGS} logoUrl={LOGO_URL} saveSettings={saveSettings} />,
  );
  return { saveSettings };
}

describe("ChurchSettingsForm", () => {
  it("should save the changed profile and confirm with a toast", async () => {
    const { saveSettings } = renderForm();
    const user = userEvent.setup();

    await user.clear(screen.getByLabelText("Church name"));
    await user.type(screen.getByLabelText("Church name"), "Grace Chapel");
    await user.clear(screen.getByLabelText("Location"));
    await user.type(screen.getByLabelText("Location"), "Independence Avenue");
    await chooseSelectOption(user, screen.getByLabelText("Currency"), "USD");
    await chooseSelectOption(user, screen.getByLabelText("Time zone"), "Europe/London");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(saveSettings).toHaveBeenCalledWith({
      settings: {
        churchName: "Grace Chapel",
        currency: "USD",
        timeZone: "Europe/London",
        financeMode: "summary",
        logoPath: "logo-1.png",
        location: "Independence Avenue",
      },
      logoFile: null,
    });
    expect(await screen.findByText("Church profile saved")).toBeInTheDocument();
  });

  it("should send no logo path after Remove", async () => {
    const { saveSettings } = renderForm();

    await userEvent.click(screen.getByRole("button", { name: "Remove logo" }));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(saveSettings).toHaveBeenCalledWith(
      expect.objectContaining({ settings: expect.objectContaining({ logoPath: null }) as object }),
    );
    expect(screen.queryByRole("img", { name: "Logo preview" })).not.toBeInTheDocument();
  });

  it("should show the name error inline and not save", async () => {
    const { saveSettings } = renderForm();

    await userEvent.clear(screen.getByLabelText("Church name"));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Enter the church name.")).toBeInTheDocument();
    expect(saveSettings).not.toHaveBeenCalled();
  });

  it("should show a refused save as a plain message", async () => {
    renderForm({
      ok: false,
      error: { code: "forbidden", message: "You do not have permission to do that." },
    });

    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("You do not have permission to do that.")).toBeInTheDocument();
  });
});
