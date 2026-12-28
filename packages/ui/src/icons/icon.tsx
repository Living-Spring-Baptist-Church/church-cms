import {
  Bell,
  CalendarClock,
  CalendarDays,
  ChartColumn,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Copy,
  Ellipsis,
  FileText,
  HandHeart,
  House,
  Info,
  LogOut,
  MapPin,
  MessageSquare,
  Minus,
  Moon,
  PhoneCall,
  Plus,
  Quote,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
  UserRound,
  UsersRound,
  Wallet,
  X,
} from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "#helpers/cn.utils";

const ICONS = {
  bell: Bell,
  "calendar-clock": CalendarClock,
  "calendar-days": CalendarDays,
  "chart-column": ChartColumn,
  check: Check,
  "chevron-down": ChevronDown,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
  "circle-alert": CircleAlert,
  "clipboard-check": ClipboardCheck,
  "clipboard-list": ClipboardList,
  clock: Clock,
  copy: Copy,
  ellipsis: Ellipsis,
  "file-text": FileText,
  "hand-heart": HandHeart,
  house: House,
  info: Info,
  "log-out": LogOut,
  "map-pin": MapPin,
  "message-square": MessageSquare,
  minus: Minus,
  moon: Moon,
  "phone-call": PhoneCall,
  plus: Plus,
  quote: Quote,
  "scroll-text": ScrollText,
  search: Search,
  settings: Settings,
  "shield-check": ShieldCheck,
  sun: Sun,
  "user-check": UserCheck,
  "user-round": UserRound,
  users: Users,
  "users-round": UsersRound,
  wallet: Wallet,
  x: X,
} as const;

export type IconName = keyof typeof ICONS;

export const ICON_NAMES = Object.keys(ICONS) as readonly IconName[];

export type IconProps = Omit<ComponentProps<"svg">, "children"> & {
  name: IconName;
};

/** The one icon entry point. Icons are decorative: put the meaning in text beside them. */
export function Icon({ name, className, ...svgProps }: IconProps) {
  const IconComponent = ICONS[name];
  return (
    <IconComponent
      data-slot="icon"
      aria-hidden="true"
      focusable="false"
      className={cn("size-4 shrink-0", className)}
      {...svgProps}
    />
  );
}
