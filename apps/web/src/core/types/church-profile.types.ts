/** The church name and, when one is set, the public URL of its logo. */
export type ChurchProfile = {
  readonly churchName: string;
  readonly logoUrl: string | null;
};
