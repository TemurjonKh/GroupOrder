import Link from "next/link";
import { HourglassMedium, Prohibit, ThumbsUp, WarningCircle } from "@phosphor-icons/react/ssr";
import { Avatar, BrandLogo, DishPhoto } from "./ui";
import type { Answer } from "@/lib/round";
import type { Member, OrderPick, Restaurant } from "@/lib/types";
import { getT } from "@/lib/i18n";
import { dishName, restaurantName } from "@/lib/names";
import { formatKrw, optionsLabel, totalLabel } from "@/lib/round";
import { TONE_STYLE, quickChat } from "@/lib/quick-chat";

export type SuggestedRestaurant = {
  restaurant: Pick<Restaurant, "id" | "name" | "name_en" | "name_ko" | "logo" | "logo_bg">;
  by: Member[];
  href: string;
};

const sum = (picks: OrderPick[]) => ({
  total: picks.reduce((n, p) => n + (p.price_at_pick ?? 0) * p.qty, 0),
  unpriced: picks.reduce((n, p) => n + (p.price_at_pick === null ? p.qty : 0), 0),
});

/** Each dish gets its own photo and price; people without a pick get a coloured badge, so gaps stand out. */
export async function MembersPanel({ answers, suggested = [], paid, chats, chatButton, children }: {
  answers: Answer[]; suggested?: SuggestedRestaurant[]; paid?: Set<string>;
  /** Each member's quick-chat line this round, by user id, and the button to post one. */
  chats?: Map<string, string>; chatButton?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { lang, t } = await getT();
  const allPicks = answers.flatMap((a) => (a.kind === "picked" ? a.picks : []));
  const group = sum(allPicks);
  return (
    <section aria-label={t("Members", "멤버")}
      className="rounded-[20px] border border-line border-t-4 border-t-brand-gold bg-surface p-5 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-extrabold tracking-tight">{t("Today's picks", "오늘의 메뉴")}</h2>
        {chatButton}
      </div>
      <ul className="divide-y divide-line">
        {answers.map((answer) => (
          <li key={answer.member.user_id} className="py-3">
            <div className="flex items-center gap-3">
              <span className={answer.kind === "skipped" ? "opacity-50 grayscale" : ""}>
                <Avatar src={answer.member.avatar} name={answer.member.name} size={44} />
              </span>
              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm font-semibold ${answer.kind === "skipped" ? "text-muted" : ""}`}>
                  {answer.member.name}
                  {answer.member.role === "leader" && <span className="font-normal text-muted"> ({t("leader", "리더")})</span>}
                </p>
                {answer.member.department && <span className="block text-xs text-muted">{answer.member.department}</span>}
                {(() => {
                  const line = quickChat(chats?.get(answer.member.user_id) ?? "");
                  return line && (
                    <span className={`rise mt-1 mb-0.5 inline-flex max-w-full items-center gap-1.5 rounded-2xl rounded-tl-sm border-l-4 px-3 py-1.5 text-sm font-semibold text-ink shadow-sm ${TONE_STYLE[line.tone]}`}>
                      <span aria-hidden>{line.emoji}</span><span className="min-w-0">{lang === "ko" ? line.ko : line.en}</span>
                    </span>
                  );
                })()}
                {answer.kind === "joining" && (
                  <Badge className="bg-ok-soft text-on-ok-soft"><span aria-hidden>🙋</span>{t("Coming to eat", "같이 먹어요")}</Badge>
                )}
                {paid?.has(answer.member.user_id) && (
                  <Badge className="bg-ok-soft text-on-ok-soft"><span aria-hidden>✅</span>{t("Paid", "송금 완료")}</Badge>
                )}
                {answer.kind === "skipped" && (
                  <Badge className="bg-danger-soft text-on-danger-soft"><Prohibit aria-hidden size={16} weight="bold" />{t("Not joining today", "오늘은 불참")}</Badge>
                )}
                {answer.kind === "no_answer" && (answer.removed
                  ? <Badge className="bg-danger-soft text-on-danger-soft"><WarningCircle aria-hidden size={16} weight="bold" />{t("Removed, needs to repick", "메뉴가 빠져서 다시 골라야 함")}</Badge>
                  : <Badge className="bg-warn-soft text-on-warn-soft"><HourglassMedium aria-hidden size={16} weight="bold" />{t("No answer yet", "아직 응답 없음")}</Badge>)}
              </div>
              {suggested.filter((s) => s.by.some((m) => m.user_id === answer.member.user_id)).map(({ restaurant, href }) => (
                <Link key={restaurant.id} href={href}
                  title={t(`${answer.member.name} suggests ${restaurantName(restaurant, lang)}`, `${answer.member.name}님이 ${restaurantName(restaurant, lang)}을(를) 추천`)}
                  className="flex max-w-[11rem] shrink-0 items-center gap-1.5 rounded-full border border-accent bg-accent-soft py-1 pr-3 pl-1 text-xs font-semibold text-on-accent-soft transition hover:border-ink">
                  <BrandLogo restaurant={restaurant} size={26} />
                  <ThumbsUp aria-hidden size={14} weight="fill" className="shrink-0" />
                  <span className="truncate"><span className="sr-only">{t("Suggests ", "추천: ")}</span>{restaurantName(restaurant, lang)}</span>
                </Link>
              ))}
              {answer.kind === "picked" && answer.picks.length > 1 && (
                <p className="shrink-0 text-right text-sm font-bold tabular-nums">{totalLabel(sum(answer.picks).total, sum(answer.picks).unpriced, lang)}</p>
              )}
            </div>
            {answer.kind === "picked" && (
              <ul className="mt-2.5 space-y-2.5">
                {answer.picks.map((pick) => (
                  <li key={pick.id} className="flex items-center gap-3">
                    {/* The dish in a circle, with its restaurant's logo pinned to the corner. */}
                    <span className="relative shrink-0">
                      <DishPhoto src={pick.menu_item!.photo} alt={dishName(pick.menu_item!, lang)} size={80} sizes="80px" round />
                      <span className="absolute -right-1 -bottom-1 rounded-full ring-2 ring-surface">
                        <BrandLogo restaurant={pick.menu_item!.restaurant} size={32} round />
                      </span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug font-semibold break-words">
                        {dishName(pick.menu_item!, lang)}
                        {pick.qty > 1 && <span className="text-muted"> x{pick.qty}</span>}
                      </p>
                      {Object.keys(pick.options).length > 0 && <p className="text-xs text-muted">{optionsLabel(pick.options)}</p>}
                      <p className="mt-1 truncate text-xs text-muted">{restaurantName(pick.menu_item!.restaurant, lang)}</p>
                    </div>
                    <p className={`shrink-0 text-right tabular-nums ${pick.price_at_pick === null ? "max-w-20 text-xs text-muted" : "text-sm font-bold"}`}>
                      {formatKrw(pick.price_at_pick === null ? null : pick.price_at_pick * pick.qty, lang)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {allPicks.length > 0 && (
        <p className="flex items-baseline justify-between gap-3 border-t-2 border-ink pt-3 font-display">
          <span className="font-bold whitespace-nowrap">{t("Total so far", "지금까지 합계")}</span>
          <span className="text-right text-lg font-extrabold tabular-nums">{totalLabel(group.total, group.unpriced, lang)}</span>
        </p>
      )}
      {children}
    </section>
  );
}

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`mt-1 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-bold ${className}`}>{children}</span>;
}
