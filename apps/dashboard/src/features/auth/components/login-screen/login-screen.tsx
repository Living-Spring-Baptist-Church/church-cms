import { Alert } from "@lbc/ui";

import type { LoginStep } from "@core/auth/login-step";
import { AUTH_COPY } from "@core/copy/auth.copy";
import type { LoginNotice } from "@core/types/auth.types";
import {
  confirmEnrolmentAction,
  logoutAction,
  signInAction,
  startEnrolmentAction,
  verifyLoginCodeAction,
} from "@core/services/auth/auth.actions";
import { AuthScreen } from "@features/auth/components/auth-screen/auth-screen";
import { LoginForm } from "@features/auth/components/login-form/login-form";
import { LogoutButton } from "@features/auth/components/logout-button/logout-button";
import { TotpCodeForm } from "@features/auth/components/totp-code-form/totp-code-form";
import { TotpEnrolForm } from "@features/auth/components/totp-enrol-form/totp-enrol-form";

type LoginScreenProps = {
  step: Exclude<LoginStep, "complete">;
  /** Why the visitor is on the login page, shown above the password form. */
  notice: LoginNotice;
};

function renderStep(step: LoginScreenProps["step"]) {
  switch (step) {
    case "password":
      return {
        heading: AUTH_COPY.login.heading,
        description: AUTH_COPY.login.description,
        body: <LoginForm signIn={signInAction} />,
      };
    case "verify_code":
      return {
        heading: AUTH_COPY.verify.heading,
        description: AUTH_COPY.verify.description,
        body: (
          <TotpCodeForm
            label={AUTH_COPY.verify.codeLabel}
            submitLabel={AUTH_COPY.verify.submit}
            pendingLabel={AUTH_COPY.verify.submitting}
            submitCode={verifyLoginCodeAction}
          />
        ),
      };
    case "enrol":
      return {
        heading: AUTH_COPY.enrol.heading,
        description: AUTH_COPY.enrol.requiredDescription,
        body: (
          <TotpEnrolForm
            startEnrolment={startEnrolmentAction}
            confirmEnrolment={confirmEnrolmentAction}
          />
        ),
      };
  }
}

function renderNotice(notice: LoginNotice) {
  if (notice === "idle") {
    return (
      <Alert variant="info" role="status">
        {AUTH_COPY.idleNotice}
      </Alert>
    );
  }
  if (notice === "password_set") {
    return (
      <Alert variant="success" role="status">
        {AUTH_COPY.passwordSetNotice}
      </Alert>
    );
  }
  return null;
}

/** The login page content: logo, the card for the current step, and a way out of a half finished login. */
export function LoginScreen({ step, notice }: LoginScreenProps) {
  const { heading, description, body } = renderStep(step);
  return (
    <AuthScreen
      heading={heading}
      description={description}
      shouldFocusHeading={step !== "password"}
    >
      {step === "password" ? renderNotice(notice) : null}
      {body}
      {step === "password" ? null : <LogoutButton signOut={logoutAction} variant="ghost" />}
    </AuthScreen>
  );
}
