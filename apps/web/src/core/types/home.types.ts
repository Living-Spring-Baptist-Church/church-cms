export type PublicQuote = {
  readonly id: string;
  readonly source: string;
  readonly body: string;
  readonly publishAt: string | null;
};

export type PublicAnnouncement = {
  readonly id: string;
  readonly title: string;
  readonly body: string | null;
  readonly imageUrl: string | null;
  readonly publishAt: string | null;
};

export type PublicServiceTime = {
  readonly id: string;
  readonly name: string;
  readonly dayOfWeek: number;
  readonly startsAtTime: string;
  readonly type: string;
};

export type HomePageData = {
  readonly quote: PublicQuote | null;
  readonly announcements: readonly PublicAnnouncement[];
  readonly serviceTimes: readonly PublicServiceTime[];
  readonly hasError: boolean;
};
