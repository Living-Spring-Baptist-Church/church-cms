import type { Currency, FinanceMode } from "@core/data/settings.data";

/** The church profile as the settings page shows it. */
export type ChurchSettings = {
  readonly churchName: string;
  readonly currency: Currency;
  readonly timeZone: string;
  readonly financeMode: FinanceMode;
  readonly logoPath: string | null;
  readonly location: string | null;
  /** Changes on every save, so the form can start again from the saved values. */
  readonly updatedAt: string;
};

/** What the shell shows: the church name and, when one is set, the public logo URL. */
export type ChurchBrand = {
  readonly churchName: string;
  readonly logoUrl: string | null;
};
