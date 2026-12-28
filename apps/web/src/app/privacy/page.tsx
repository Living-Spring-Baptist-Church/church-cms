import type { Metadata } from "next";

import { PRIVACY_COPY } from "@core/copy/legal.copy";
import { LegalDocument } from "@features/site/components";

export const metadata: Metadata = {
  title: PRIVACY_COPY.pageTitle,
  description: PRIVACY_COPY.intro,
};

export default function PrivacyPage() {
  return <LegalDocument content={PRIVACY_COPY} />;
}
