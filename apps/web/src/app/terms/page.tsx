import type { Metadata } from "next";

import { TERMS_COPY } from "@core/copy/legal.copy";
import { LegalDocument } from "@features/site/components";

export const metadata: Metadata = {
  title: TERMS_COPY.pageTitle,
  description: TERMS_COPY.intro,
};

export default function TermsPage() {
  return <LegalDocument content={TERMS_COPY} />;
}
