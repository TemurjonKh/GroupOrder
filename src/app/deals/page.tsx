import Link from "next/link";
import { Tag } from "@phosphor-icons/react/ssr";
import { AppHeader } from "@/components/app-header";
import { BrandLogo, DishPhoto, PageTitle, buttonStyles } from "@/components/ui";
import { getRestaurants } from "@/lib/data";
import { sampleDeals } from "@/lib/deals";
import { getT } from "@/lib/i18n";
import { dishName, restaurantName } from "@/lib/names";
import { formatKrw } from "@/lib/round";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Lunch deals", "점심 특가") };
}

// Limited-time lunch offers from restaurants near Inha. For the demo the page shows sample deals
// built from real dishes (src/lib/deals.ts), each marked "Sample".
export default async function DealsPage() {
  const { lang, t } = await getT();
  const deals = sampleDeals(await getRestaurants());
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <PageTitle>{t("Lunch deals", "점심 특가")}</PageTitle>
        <p className="mt-3 max-w-[65ch] text-muted">
          {t("Limited-time lunch offers from restaurants near Inha.", "인하대 근처 식당의 기간 한정 점심 특가예요.")}
        </p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-gold-soft px-3 py-2 text-sm font-semibold ring-1 ring-brand-gold">
          <span aria-hidden>🧪</span>
          {t("Sample deals for the demo: real dishes and prices, example discounts.", "데모용 예시 특가예요: 실제 메뉴와 가격, 예시 할인.")}
        </p>
        {deals.length > 0 ? (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {deals.map((deal) => (
              <li key={deal.dish.id} className="flex flex-col overflow-hidden rounded-[22px] border border-t-4 border-line border-t-brand-red bg-surface">
                <div className="relative">
                  <DishPhoto src={deal.dish.photo} sizes="(max-width: 640px) 100vw, 320px" className="aspect-[4/3] w-full rounded-none" />
                  <span className="absolute top-3 left-3 rounded-xl bg-brand-red px-2.5 py-1 font-display text-lg font-extrabold text-white shadow-sm">-{deal.off}%</span>
                  <span className="absolute top-3 right-3 rounded-lg bg-brand-gold px-2 py-0.5 text-xs font-bold">{t("Sample", "예시")}</span>
                </div>
                <div className="flex flex-1 flex-col gap-1 p-4">
                  <span className="flex items-center gap-2 text-sm text-muted">
                    <BrandLogo restaurant={deal.restaurant} size={24} />{restaurantName(deal.restaurant, lang)}
                  </span>
                  <span className="font-display text-xl leading-snug font-extrabold tracking-tight">{dishName(deal.dish, lang)}</span>
                  <span className="mt-auto flex items-baseline gap-2 pt-2">
                    <span className="font-display text-2xl font-extrabold text-brand-red">{formatKrw(deal.dealPrice, lang)}</span>
                    <span className="text-sm text-muted line-through">{formatKrw(deal.price, lang)}</span>
                  </span>
                  <span className="text-sm font-semibold text-on-accent-soft">{lang === "ko" ? deal.ko : deal.en}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-8 rounded-[20px] border border-dashed border-line px-6 py-12 text-center">
            <Tag aria-hidden size={36} weight="bold" className="mx-auto text-accent" />
            <p className="mt-3 font-display text-2xl font-extrabold tracking-tight">{t("No deals yet", "아직 특가가 없어요")}</p>
            <p className="mt-2 mb-5 text-muted">{t("When a restaurant runs a lunch deal, it shows up here.", "식당에서 점심 특가를 열면 여기에 보여요.")}</p>
            <Link href="/map" className={buttonStyles.secondary}>{t("Find a meal near Inha", "인하대 근처 식사 찾기")}</Link>
          </div>
        )}
      </main>
    </>
  );
}
