import type { Metadata } from "next";

import { EmptyState, ErrorState } from "@lbc/ui";

import { SUPER_ADMIN_ROLES } from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { SETTINGS_COPY } from "@core/copy/settings.copy";
import { ROUTES } from "@core/data/routes.data";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { saveChurchSettingsAction } from "@core/services/settings/settings.actions";
import { loadChurchBrand, loadChurchSettings } from "@core/services/settings/settings.service";
import { ChurchSettingsForm, SettingsNav } from "@features/settings/components";

const copy = SETTINGS_COPY.church;

export const metadata: Metadata = { title: copy.pageTitle };

/** SET-01: the super admin edits the church name, logo, currency, time zone and finance mode. */
export default async function ChurchSettingsPage() {
  const { client } = await requireRole(SUPER_ADMIN_ROLES);
  const [result, brand] = await Promise.all([loadChurchSettings(client), loadChurchBrand(client)]);
  let body;
  if (!result.ok) {
    body = (
      <ErrorState
        title={copy.error.title}
        titleAs="h2"
        message={result.error.message}
        retryLabel={copy.error.retry}
        retryHref={ROUTES.settingsChurch}
      />
    );
  } else if (result.data === null) {
    body = <EmptyState message={copy.empty} />;
  } else {
    body = (
      <ChurchSettingsForm
        key={result.data.updatedAt}
        settings={result.data}
        logoUrl={brand.logoUrl}
        saveSettings={saveChurchSettingsAction}
      />
    );
  }
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <SettingsNav currentSectionId="church" />
      <section aria-labelledby="church-heading" className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 id="church-heading" className="text-2xl font-semibold text-primary">
            {copy.heading}
          </h1>
          <p className="text-muted-foreground">{copy.description}</p>
        </header>
        {body}
      </section>
    </main>
  );
}
