import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/ssr";
import { BrandLogo, DishPhoto } from "./ui";
import { getRestaurants } from "@/lib/data";
import { dishKind } from "@/lib/dish-kind";
import { getT } from "@/lib/i18n";
import { dishName, restaurantName, type Lang, type T } from "@/lib/names";
import { formatKrw } from "@/lib/round";

type Restaurants = Awaited<ReturnType<typeof getRestaurants>>;
type Pick = { restaurant: Restaurants[number]; dish: Restaurants[number]["menu_items"][number] };

// How wide the page's centred column is, and the screen width from which a rail fits on each side
// (column + two rails of at least 200px). Literal classes, so Tailwind sees them.
const SHOW_FROM = {
  md: "min-[900px]:flex", // max-w-md, 28rem
  lg: "min-[960px]:flex", // max-w-lg, 32rem
  "3xl": "min-[1180px]:flex", // max-w-3xl, 48rem
  "4xl": "min-[1300px]:flex", // max-w-4xl, 56rem
  "5xl": "min-[1430px]:flex", // max-w-5xl, 64rem
} as const;
const COLUMN_REM = { md: 28, lg: 32, "3xl": 48, "4xl": 56, "5xl": 64 } as const;
export type Column = keyof typeof COLUMN_REM;

/** Today's day number in Seoul, so the dishes change once a day and every visitor sees the same ones. */
function seoulDay() {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
  return Math.floor(Date.parse(date) / 86_400_000);
}

/** Real meals (not drinks or sides) with a photo and a price, from different restaurants, in an order that changes daily. */
async function railDishes(count: number): Promise<Pick[]> {
  const restaurants = await getRestaurants();
  const day = seoulDay();
  // A small deterministic shuffle (same result for the whole day).
  const rank = (s: string) => { let h = day; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const pools = restaurants
    .map((r) => ({ r, dishes: r.menu_items.filter((d) => d.photo && d.price && dishKind(d) === "meal").sort((a, b) => rank(a.id) - rank(b.id)) }))
    .filter((p) => p.dishes.length)
    .sort((a, b) => rank(a.r.id) - rank(b.r.id));
  const picks: Pick[] = [];
  for (let i = 0; picks.length < count && pools.some((p) => p.dishes[i]); i++) {
    for (const p of pools) if (p.dishes[i] && picks.length < count) picks.push({ restaurant: p.r, dish: p.dishes[i] });
  }
  return picks;
}

/**
 * On wide screens the space beside a page's centred column shows real dishes from restaurants near
 * Inha, drifting slowly (up on the left, down on the right). Each one opens the food map searched
 * for it. Hidden on phones and tablets, paused on hover, still when the visitor prefers less motion.
 */
export async function SideRails({ column }: { column: Column }) {
  const { lang, t } = await getT();
  const picks = await railDishes(16);
  if (picks.length < 4) return null;
  const half = Math.ceil(picks.length / 2);
  const width = `calc((100vw - ${COLUMN_REM[column]}rem) / 2)`;
  return (
    <>
      <Rail side="left" width={width} show={SHOW_FROM[column]} picks={picks.slice(0, half)} lang={lang} t={t}
        title={t("Hungry yet?", "출출하지 않아요?")} sub={t("Lunch ideas near Inha", "인하대 근처 점심 추천")} />
      <Rail side="right" width={width} show={SHOW_FROM[column]} picks={picks.slice(half)} lang={lang} t={t}
        title={t("Eat together", "같이 먹어요")} sub={t("Tap a dish to find it", "메뉴를 눌러 찾아보세요")} />
    </>
  );
}

function Rail({ side, width, show, picks, lang, t, title, sub }: {
  side: "left" | "right"; width: string; show: string; picks: Pick[]; lang: Lang; t: T; title: string; sub: string;
}) {
  return (
    <aside aria-label={sub} style={{ width }}
      className={`fixed top-16 bottom-0 z-10 hidden justify-center px-4 py-6 print:hidden ${show} ${side === "left" ? "left-0" : "right-0"}`}>
      <div className="flex w-full max-w-[250px] flex-col">
        <p className="font-display text-base leading-tight font-extrabold tracking-tight xl:text-lg">{title} <span aria-hidden>{side === "left" ? "😋" : "🍱"}</span></p>
        <p className="mb-3 text-xs font-semibold text-muted">{sub}</p>
        {/* Two copies of the list scroll as one endless loop; the second is for the eye only. */}
        <div className="rail-mask relative min-h-0 flex-1 overflow-hidden">
          <div className={`rail-track flex flex-col ${side === "right" ? "rail-down" : ""}`} style={{ "--n": picks.length } as React.CSSProperties}>
            {[0, 1].map((copy) => (
              <ul key={copy} aria-hidden={copy === 1 || undefined} className="flex flex-col gap-3 pb-3">
                {picks.map(({ restaurant, dish }) => (
                  <li key={dish.id}>
                    <Link href={`/map?q=${encodeURIComponent(dish.name)}`} tabIndex={copy === 1 ? -1 : undefined}
                      className="group block overflow-hidden rounded-[20px] border border-line bg-surface shadow-lift transition duration-200 hover:-translate-y-0.5 hover:border-accent">
                      <span className="relative block">
                        <DishPhoto src={dish.photo} sizes="250px" className="aspect-[4/3] w-full rounded-none!" />
                        <span className="absolute top-2 left-2 rounded-full bg-surface/95 p-0.5 shadow"><BrandLogo restaurant={restaurant} size={26} round /></span>
                      </span>
                      <span className="block p-3">
                        <span className="block truncate text-xs font-semibold text-muted">{restaurantName(restaurant, lang)}</span>
                        <span className="line-clamp-2 text-sm leading-snug font-bold">{dishName(dish, lang)}</span>
                        <span className="mt-1.5 flex items-center justify-between">
                          <span className="text-sm font-extrabold tabular-nums">{formatKrw(dish.price, lang)}</span>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-accent">
                            {t("Find it", "찾기")} <ArrowRight aria-hidden size={12} weight="bold" className="transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
        <Link href="/groups/new" className="mt-3 flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-accent px-4 text-sm font-bold text-on-accent transition hover:bg-accent-hover">
          {t("Start a group lunch", "같이 먹기 시작")} <ArrowRight aria-hidden size={14} weight="bold" />
        </Link>
      </div>
    </aside>
  );
}
