import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { createRequestLoginService } from "@core/auth/request-context";
import { AUTH_COPY } from "@core/copy/auth.copy";
import {
  LOGIN_REASON_IDLE,
  LOGIN_REASON_PARAM,
  LOGIN_REASON_PASSWORD_SET,
} from "@core/data/auth.data";
import { ROUTES } from "@core/data/routes.data";
import type { LoginNotice } from "@core/types/auth.types";
import { LoginScreen } from "@features/auth/components/login-screen/login-screen";

export const metadata: Metadata = { title: AUTH_COPY.login.pageTitle };

type LoginPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const NOTICE_BY_REASON: Readonly<Record<string, LoginNotice>> = {
  [LOGIN_REASON_IDLE]: "idle",
  [LOGIN_REASON_PASSWORD_SET]: "password_set",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const reason = (await searchParams)[LOGIN_REASON_PARAM];
  const loginService = await createRequestLoginService("read_only");
  const stepResult = await loginService.loadLoginStep();
  if (!stepResult.ok) {
    throw new Error(stepResult.error.message);
  }
  if (stepResult.data === "complete") {
    redirect(ROUTES.home);
  }
  const notice = typeof reason === "string" ? (NOTICE_BY_REASON[reason] ?? "none") : "none";
  return <LoginScreen step={stepResult.data} notice={notice} />;
}
