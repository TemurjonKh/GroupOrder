import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin } from "@phosphor-icons/react/ssr";
import { AppHeader } from "@/components/app-header";
import { FilterList } from "@/components/client-bits";
import { HalalBadge } from "@/components/halal-bits";
import { Card, PageTitle, buttonStyles } from "@/components/ui";
import { getFoodNeeds, getHalalData } from "@/lib/data";
import { HALAL_LEVELS, HALAL_LEVEL_KEYS, halalStatus } from "@/lib/halal";
import { getT } from "@/lib/i18n";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Halal food near Inha", "인하대 근처 할랄 음식") };
}

/**
 * Halal food near campus, said honestly: map tags, member reports and "often halal" cuisines are
 * kept apart, and nothing is called halal on a guess.
 */
export default async function HalalPage() {
  const [{ places, reports, userId }, needs] = await Promise.all([getHalalData(), getFoodNeeds()]);
  const { lang, t } = await getT();
  const rows = places
    .map((place) => ({ place, status: halalStatus(place, reports, userId) }))
    .filter(({ status }) => status.kind !== "none" || status.tagged);
  const good = (r: (typeof rows)[number]) => r.status.tagged || r.status.level === "certified" || r.status.level === "self_certified" || r.status.level === "muslim_friendly";
  // Halal first, then "ask to confirm", nearest first within each.
  rows.sort((a, b) => Number(good(b)) - Number(good(a)) || a.place.distance_m - b.place.distance_m);
  const noPork = needs?.avoid.includes("no_pork_alcohol");

  return (
    <>
      <AppHeader />
      <main className="w-full space-y-8 px-4 py-6 sm:px-6 lg:px-8">
        <section className="relative overflow-hidden rounded-[24px] bg-[#0f5b46] px-5 pt-6 pb-24 text-white sm:rounded-[28px] sm:px-6 sm:py-9 md:px-12 md:py-12">
          <div className="relative z-10 md:max-w-[60%]">
            <p className="font-semibold opacity-90">{t("For our Muslim coworkers and classmates", "무슬림 동료와 친구들을 위해")}</p>
            <PageTitle>{t("Halal food near Inha", "인하대 근처 할랄 음식")} <span aria-hidden>🥙</span></PageTitle>
            <p className="mt-3 max-w-xl opacity-90 sm:text-lg">
              {t("Search places that are tagged or reported halal. We never call a place halal on a guess: each one shows where the information comes from.",
                "할랄로 표시되었거나 제보된 곳을 찾아보세요. 추측으로 할랄이라고 하지 않아요. 정보의 출처를 항상 함께 보여 줘요.")}
            </p>
          </div>
          <Image aria-hidden src="/emoji/stuffed-flatbread.png" alt="" width={200} height={200} className="bob absolute -right-3 -bottom-6 w-28 opacity-95 sm:-right-6 sm:-bottom-8 sm:w-40 md:top-1/2 md:right-12 md:bottom-auto md:w-52 md:-translate-y-1/2" />
        </section>

        <section aria-label={t("What the labels mean", "표시의 의미")} className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {HALAL_LEVEL_KEYS.map((key) => (
            <div key={key} className="rounded-[18px] border border-line bg-surface p-3">
              <p className="text-sm font-bold">{HALAL_LEVELS[key].emoji} {lang === "ko" ? HALAL_LEVELS[key].ko : HALAL_LEVELS[key].en}</p>
              <p className="mt-0.5 text-xs text-muted">{lang === "ko" ? HALAL_LEVELS[key].hint[1] : HALAL_LEVELS[key].hint[0]}</p>
            </div>
          ))}
        </section>

        <section>
          <h2 className="mb-4 font-display text-3xl font-extrabold tracking-tight">{t("Places", "식당")}</h2>
          <FilterList
            placeholder={t("Search: kebab, Uzbek, curry, plov…", "검색: 케밥, 우즈벡, 커리, 플로프…")}
            empty={t("Nothing matches. Know a place? Open it on the food map and report it.", "찾는 곳이 없어요. 아는 곳이 있다면 푸드맵에서 열어 제보해 주세요.")}
            filters={[
              { key: "", label: t("All", "전체") },
              { key: "halal", label: t("✅ Halal", "✅ 할랄") },
              { key: "maybe", label: t("❓ Ask to confirm", "❓ 확인 필요") },
              { key: "reported", label: t("🙋 Reported by members", "🙋 멤버 제보") },
            ]}
            items={rows.map(({ place, status }) => ({
              id: place.id,
              text: [place.name, place.name_en, place.cuisine, place.kind].filter(Boolean).join(" ").toLowerCase(),
              tags: [...(good({ place, status }) ? ["halal"] : []), ...(status.kind === "maybe" ? ["maybe"] : []), ...(status.kind === "reported" ? ["reported"] : [])],
              node: (
                <Link href={`/places/${place.id}#halal`} className="group flex h-full items-center gap-4 rounded-[20px] border border-line bg-surface p-4 transition duration-200 hover:-translate-y-0.5 hover:border-ink hover:shadow-lift">
                  <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-soft text-3xl">{/kebab|kebob|케밥/i.test(`${place.name} ${place.cuisine}`) ? "🥙" : /indian|curry|커리|인도/i.test(`${place.name} ${place.cuisine}`) ? "🍛" : "🍽️"}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-xl font-extrabold tracking-tight">{(lang === "en" && place.name_en) || place.name}</span>
                    <span className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
                      <span className="inline-flex items-center gap-0.5"><MapPin aria-hidden size={14} weight="fill" />{place.distance_m} m</span>
                      {place.cuisine && <span>· {place.cuisine}</span>}
                    </span>
                    <span className="mt-1.5 flex flex-wrap gap-1"><HalalBadge status={status} lang={lang} />{status.tagged && status.kind === "reported" && <HalalBadge status={{ ...status, kind: "tagged" }} lang={lang} />}</span>
                  </span>
                  <ArrowRight aria-hidden size={18} className="shrink-0 text-muted transition-transform group-hover:translate-x-1" />
                </Link>
              ),
            }))}
          />
        </section>

        <div className="grid gap-3 md:grid-cols-2">
          <Card className="p-4 sm:p-5">
            <h2 className="font-display text-xl font-extrabold tracking-tight">🙋 {t("Know a halal place we're missing?", "빠진 할랄 식당을 알고 있나요?")}</h2>
            <p className="mt-1 text-sm text-muted">{t("Open it on the food map and tap “Halal: what do you know?”. Your report helps every Muslim student and coworker near Inha.", "푸드맵에서 그 식당을 열고 “할랄 정보 알려 주기”를 누르세요. 인하대 근처 모든 무슬림 학생과 동료에게 도움이 돼요.")}</p>
            <Link href="/map" className={`${buttonStyles.primary} mt-4`}>🗺️ {t("Open the food map", "푸드맵 열기")}</Link>
          </Card>
          <Card className="p-4 sm:p-5">
            <h2 className="font-display text-xl font-extrabold tracking-tight">🍔 {t("Ordering from chains?", "프랜차이즈에서 주문할 때는?")}</h2>
            <p className="mt-1 text-sm text-muted">
              {t("No chain near Inha says its meat is halal. Set “No pork or alcohol” in My diet and Bapgo puts dishes without them first and warns you about the rest. That's pork-free, not halal.",
                "인하대 근처 프랜차이즈 중 할랄 고기라고 밝힌 곳은 없어요. 내 식단에서 “돼지고기·주류 제외”를 설정하면 해당 없는 메뉴를 먼저 보여 주고 나머지는 경고해 줘요. 할랄이 아니라 돼지고기 없음이에요.")}
            </p>
            <Link href="/account/food" className={`${noPork ? buttonStyles.secondary : buttonStyles.primary} mt-4`}>{noPork ? t("✅ It's on in My diet", "✅ 내 식단에 설정됨") : t("🥗 Set it in My diet", "🥗 내 식단에서 설정")}</Link>
          </Card>
        </div>

        <p className="text-xs leading-relaxed text-muted">
          {t("Sources: halal tags by OpenStreetMap contributors (diet:halal), and reports from Bapgo members. Labels follow Korea Tourism Organization's levels for Muslim-friendly restaurants. Always ask the restaurant if it matters to you.",
            "출처: OpenStreetMap 기여자의 할랄 표시(diet:halal), 밥고 멤버 제보. 표시는 한국관광공사의 무슬림 친화 식당 분류를 따릅니다. 중요하다면 꼭 식당에 확인하세요.")}
        </p>
      </main>
    </>
  );
}
