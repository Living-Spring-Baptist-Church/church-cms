import logoFull from "@lbc/ui/assets/brand/lbc-logo-full.png";
import Image from "next/image";
import type { ReactNode } from "react";

import { Card, CardContent, CardDescription, CardHeader } from "@lbc/ui";

import { AUTH_COPY } from "@core/copy/auth.copy";
import { StepHeading } from "@features/auth/components/step-heading/step-heading";

type AuthScreenProps = {
  heading: string;
  description: string;
  /** Move focus to the heading when the screen appears, so a screen reader announces it. */
  shouldFocusHeading: boolean;
  children: ReactNode;
};

/** The signed-out page layout: the church logo and one card. Used by login and invite acceptance. */
export function AuthScreen({
  heading,
  description,
  shouldFocusHeading,
  children,
}: AuthScreenProps) {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4 py-8"
    >
      <Image src={logoFull} alt={AUTH_COPY.logoAlt} priority className="h-auto w-48 self-center" />
      <Card>
        <CardHeader>
          <StepHeading heading={heading} shouldTakeFocus={shouldFocusHeading} />
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">{children}</CardContent>
      </Card>
    </main>
  );
}
