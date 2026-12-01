import type { Metadata } from "next";
import Link from "next/link";

import { Alert, Button } from "@lbc/ui";

import { AUTH_COPY } from "@core/copy/auth.copy";
import { INVITE_LINK_TYPE, INVITE_TOKEN_PARAM, INVITE_TYPE_PARAM } from "@core/data/auth.data";
import { ROUTES } from "@core/data/routes.data";
import { ERROR_MESSAGES } from "@core/errors/error-messages.data";
import { acceptInviteAction } from "@core/services/auth/auth.actions";
import { AcceptInviteForm } from "@features/auth/components/accept-invite-form/accept-invite-form";
import { AuthScreen } from "@features/auth/components/auth-screen/auth-screen";

export const metadata: Metadata = { title: AUTH_COPY.acceptInvite.pageTitle };

type AcceptInvitePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * LBC-19: the invite email links here. The single use token is never exchanged on page load (a
 * prefetch or link preview would spend it); only the form's server action does that.
 */
export default async function AcceptInvitePage({ searchParams }: AcceptInvitePageProps) {
  const params = await searchParams;
  const tokenHash = params[INVITE_TOKEN_PARAM];
  const isUsableLink =
    typeof tokenHash === "string" &&
    tokenHash.trim() !== "" &&
    params[INVITE_TYPE_PARAM] === INVITE_LINK_TYPE;

  if (!isUsableLink) {
    return (
      <AuthScreen
        heading={AUTH_COPY.acceptInvite.invalidHeading}
        description={AUTH_COPY.acceptInvite.invalidDescription}
        shouldFocusHeading={false}
      >
        <Alert variant="destructive" role="alert">
          {ERROR_MESSAGES.invite_link_invalid}
        </Alert>
        <Button asChild variant="outline">
          <Link href={ROUTES.login}>{AUTH_COPY.acceptInvite.goToLogin}</Link>
        </Button>
      </AuthScreen>
    );
  }
  return (
    <AuthScreen
      heading={AUTH_COPY.acceptInvite.heading}
      description={AUTH_COPY.acceptInvite.description}
      shouldFocusHeading={false}
    >
      <AcceptInviteForm tokenHash={tokenHash} acceptInvite={acceptInviteAction} />
    </AuthScreen>
  );
}
