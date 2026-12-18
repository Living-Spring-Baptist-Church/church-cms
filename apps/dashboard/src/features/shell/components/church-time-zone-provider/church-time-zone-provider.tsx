"use client";

import { createContext, useContext, type ReactNode } from "react";

import { DEFAULT_TIME_ZONE } from "@core/data/settings.data";

const ChurchTimeZoneContext = createContext<string>(DEFAULT_TIME_ZONE);

type ChurchTimeZoneProviderProps = {
  /** The configured zone, read once on the server by the dashboard layout. */
  timeZone: string;
  children: ReactNode;
};

/** Gives client components the church time zone without passing it through every parent. */
export function ChurchTimeZoneProvider({ timeZone, children }: ChurchTimeZoneProviderProps) {
  return <ChurchTimeZoneContext value={timeZone}>{children}</ChurchTimeZoneContext>;
}

/** The church time zone inside a client component; Africa/Accra outside the dashboard layout. */
export function useChurchTimeZone(): string {
  return useContext(ChurchTimeZoneContext);
}
