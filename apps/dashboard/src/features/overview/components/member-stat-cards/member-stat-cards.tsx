import { Card, CardContent } from "@lbc/ui";

import { MEMBER_STAT_CARDS, type MemberStatCardConfig } from "@core/data/overview.data";
import type { MemberCounts } from "@core/types/overview.types";
import { formatMonthYear } from "@helpers/date.utils";
import { formatCount } from "@helpers/overview.utils";

type MemberStatCardsProps = {
  counts: MemberCounts;
  /** The first day of the counted month, named under the "this month" cards. */
  monthStartsOn: string | null;
};

function captionOf(card: MemberStatCardConfig, monthName: string | null): string | null {
  return card.showsMonth ? monthName : card.caption;
}

/** OVR-01: one number per card, with its label above and an optional short caption below. */
export function MemberStatCards({ counts, monthStartsOn }: MemberStatCardsProps) {
  const monthName = monthStartsOn === null ? null : formatMonthYear(monthStartsOn);
  return (
    <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      {MEMBER_STAT_CARDS.map((card) => {
        const caption = captionOf(card, monthName);
        return (
          <li key={card.id}>
            <Card className="h-full py-4 sm:py-6">
              <CardContent className="flex flex-col gap-1 px-4 sm:px-6">
                <p className="text-sm text-muted-foreground">{card.label}</p>
                <p className="text-3xl font-semibold text-primary">
                  {formatCount(counts[card.id])}
                </p>
                {caption === null ? null : (
                  <p className="text-xs text-muted-foreground">{caption}</p>
                )}
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
