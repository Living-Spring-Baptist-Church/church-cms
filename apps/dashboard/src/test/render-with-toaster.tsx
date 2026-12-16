import { render, type RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";

import { Toaster } from "@lbc/ui";

import { SHELL_COPY } from "@core/copy/shell.copy";

/** Renders a component inside the app's Toaster, so a test can find the toast its action shows. */
export function renderWithToaster(component: ReactElement): RenderResult {
  return render(
    <Toaster regionLabel={SHELL_COPY.toastRegion} dismissLabel={SHELL_COPY.dismissToast}>
      {component}
    </Toaster>,
  );
}
