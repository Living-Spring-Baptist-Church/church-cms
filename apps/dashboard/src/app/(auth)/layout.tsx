import { connection } from "next/server";
import type { ReactNode } from "react";

import { isDemoEnvironment } from "@config/env";
import { DemoBanner } from "@features/shell/components/demo-banner/demo-banner";

type AuthLayoutProps = {
  children: ReactNode;
};

/** Wraps sign-in and invite pages so the demo banner reflects APP_ENV on every request. */
export default async function AuthLayout({ children }: AuthLayoutProps) {
  await connection();
  return (
    <div className="flex min-h-dvh flex-col">
      {isDemoEnvironment() ? <DemoBanner /> : null}
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
