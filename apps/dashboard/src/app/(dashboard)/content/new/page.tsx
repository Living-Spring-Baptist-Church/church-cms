import type { Metadata } from "next";
import Link from "next/link";

import { CONTENT_EDIT_ROLES } from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { CONTENT_COPY } from "@core/copy/content.copy";
import { ROUTES } from "@core/data/routes.data";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { saveContentItemAction } from "@core/services/content/content.actions";
import { loadChurchTimeZone } from "@core/services/settings/settings.service";
import { ContentEditorForm } from "@features/content/components";

const copy = CONTENT_COPY.editor;

export const metadata: Metadata = { title: copy.newPageTitle };

const EMPTY_CONTENT_FORM = {
  kind: "announcement" as const,
  title: "",
  slug: "",
  body: "",
  imagePath: null,
  publishAt: "",
  expiresAt: "",
};

/** CNT-07 (LBC-33): creates a new draft content item. */
export default async function NewContentPage() {
  const { client } = await requireRole(CONTENT_EDIT_ROLES);
  const timeZone = await loadChurchTimeZone(client);
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-labelledby="new-content-heading" className="flex flex-col gap-6">
        <nav aria-label={copy.breadcrumbLabel}>
          <ol className="flex items-center gap-2 text-sm text-muted-foreground">
            <li>
              <Link href={ROUTES.content} className="underline text-link">
                {copy.backToContent}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">{copy.newHeading}</li>
          </ol>
        </nav>
        <header className="flex flex-col gap-2">
          <h1 id="new-content-heading" className="text-2xl font-semibold text-primary">
            {copy.newHeading}
          </h1>
          <p className="text-muted-foreground">{copy.newDescription}</p>
        </header>
        <ContentEditorForm
          itemId={null}
          defaultValues={EMPTY_CONTENT_FORM}
          savedImageUrl={null}
          timeZone={timeZone}
          saveItem={saveContentItemAction}
        />
      </section>
    </main>
  );
}
