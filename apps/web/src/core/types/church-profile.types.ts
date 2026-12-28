/** What the public site shows for the church identity, time zone and location. */
export type ChurchProfile = {
  readonly churchName: string;
  readonly logoUrl: string | null;
  readonly timeZone: string;
  readonly location: string | null;
};
