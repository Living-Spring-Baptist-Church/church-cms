import { SITE_COPY } from "@core/copy/site.copy";
import { ROUTES } from "@core/data/routes.data";

export const WEB_THEME_STORAGE_KEY = "lbc-web-theme";
export const DEFAULT_CHURCH_TIME_ZONE = "Africa/Accra";
export const ANNOUNCEMENT_PAGE_LIMIT = 20;
export const CONTENT_MEDIA_PUBLIC_PATH = "/storage/v1/object/public/content-media";
export const DEFAULT_SITE_URL = "http://localhost:3001";
export const MAX_META_DESCRIPTION_LENGTH = 160;
export const OPEN_GRAPH_IMAGE_ALT = "Living Spring Baptist Church";

export const ISO_WEEKDAY_NAMES: Readonly<Record<number, string>> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};

export type FooterNavLink = {
  readonly label: string;
  readonly href: string;
};

export const FOOTER_NAV_LINKS: readonly FooterNavLink[] = [
  { label: SITE_COPY.footer.privacyLink, href: ROUTES.privacy },
  { label: SITE_COPY.footer.termsLink, href: ROUTES.terms },
];
