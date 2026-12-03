import { CopyButton } from "./client-bits";
import { BrandLogo, Card, DishPhoto } from "./ui";
import { feeFor, formatKrw, minimumShortfall, summaryText, totalLabel, type RestaurantSummary } from "@/lib/round";
import type { RestaurantFees, RoundMode } from "@/lib/types";
import { getT } from "@/lib/i18n";
import { restaurantName } from "@/lib/names";

/** One restaurant's order, like a delivery app's cart: dishes with photos, fees, the minimum, then who ordered what. */
export async function OrderSummary({ summary, roundTitle, personAction, fees, mode = "delivery", children }: {
  summary: RestaurantSummary;
  roundTitle: string;
  personAction?: (person: RestaurantSummary["people"][number]) => React.ReactNode;
  fees?: RestaurantFees;
  mode?: RoundMode;
  /** Extra controls under the total, such as the leader's fee form. */
  children?: React.ReactNode;
}) {
  const { restaurant } = summary;
  const { lang, t } = await getT();
  const short = mode === "dine-in" ? null : minimumShortfall(summary, fees);
  const fee = feeFor(fees, mode);
  const min = fees?.min_order ?? null;
  const progress = min ? Math.min(100, Math.round((summary.total / min) * 100)) : null;
  const shown = (item: { dish: string; dishEn: string | null }) => (lang === "en" && item.dishEn) || item.dish;
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 md:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <BrandLogo restaurant={restaurant} size={48} round />
          <div className="min-w-0">
            <h3 className="font-display text-xl font-extrabold tracking-tight">{restaurantName(restaurant, lang)}</h3>
            <p className="text-xs text-muted">
              {t(`${summary.people.length} ${summary.people.length === 1 ? "dish" : "dishes"}`, `메뉴 ${summary.people.length}개`)}
              {restaurant.phone && <> · <a href={`tel:${restaurant.phone}`} className="font-semibold text-on-accent-soft">📞 {restaurant.phone}</a></>}
              {restaurant.delivery_link && <> · <a href={restaurant.delivery_link} target="_blank" rel="noreferrer" className="font-semibold text-on-accent-soft">{t("Brand site", "브랜드 사이트")}</a></>}
            </p>
          </div>
        </div>
        <CopyButton text={summaryText(summary, roundTitle)} label={t("📋 Copy order", "📋 주문 복사")} />
      </div>
      <ul className="divide-y divide-line px-4 md:px-5">
        {summary.lines.map((line) => (
          <li key={`${line.dish}|${line.options}`} className="flex items-center gap-3 py-3">
            <DishPhoto src={line.photo} size={56} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-snug">{shown(line)}</p>
              {line.options && <p className="text-xs text-muted">{line.options}</p>}
              {line.notes.map((n) => <p key={n.who} className="text-xs text-muted">💬 {n.who}: {n.note}</p>)}
            </div>
            <span className="shrink-0 rounded-full bg-soft px-2.5 py-1 text-sm font-bold">×{line.qty}</span>
            <span className={`w-24 shrink-0 text-right text-sm tabular-nums ${line.unpriced ? "text-muted" : "font-bold"}`}>{totalLabel(line.amount, line.unpriced, lang)}</span>
          </li>
        ))}
      </ul>
      <div className="space-y-1.5 bg-soft/50 p-4 md:px-5">
        {progress !== null && (
          <div className="pb-1">
            <div className="flex justify-between text-xs font-semibold">
              <span>{short === null ? t("✅ Minimum order reached", "✅ 최소 주문 금액 달성") : t(`🧾 ${formatKrw(short)} more to the minimum`, `🧾 최소 주문까지 ${formatKrw(short, "ko")}`)}</span>
              <span className="text-muted">{formatKrw(summary.total, lang)} / {formatKrw(min, lang)}</span>
            </div>
            <span className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-line">
              <span className={`block h-full rounded-full ${short === null ? "bg-on-ok-soft" : "bg-accent"}`} style={{ width: `${progress}%` }} />
            </span>
          </div>
        )}
        {fee > 0 && (
          <p className="flex justify-between gap-3 text-sm text-muted"><span>🛵 {t("Delivery fee", "배달비")}</span><span className="tabular-nums">{formatKrw(fee, lang)}</span></p>
        )}
        <p className="flex justify-between gap-3 font-display text-lg font-extrabold">
          <span>{t("Total", "합계")}</span><span className="text-right tabular-nums">{totalLabel(summary.total + fee, summary.unpriced, lang)}</span>
        </p>
        {children}
      </div>
      <details className="border-t border-line px-4 md:px-5">
        <summary className="flex min-h-12 cursor-pointer items-center text-sm font-semibold text-muted">👥 {t(`Who ordered what (${summary.people.length})`, `누가 뭘 주문했나 (${summary.people.length})`)}</summary>
        <ul className="pb-3">
          {summary.people.map((person) => (
            <li key={person.pick_id} className="flex flex-wrap items-center justify-between gap-x-3 py-1 text-sm">
              <span className="min-w-0"><strong>{person.name}</strong> {shown(person)}{person.qty > 1 && ` ×${person.qty}`}</span>
              <span className="flex items-center gap-1 text-muted">{formatKrw(person.amount, lang)}{personAction?.(person)}</span>
            </li>
          ))}
        </ul>
      </details>
    </Card>
  );
}
