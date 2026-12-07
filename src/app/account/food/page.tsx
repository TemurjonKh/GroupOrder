import Link from "next/link";
import { saveFoodNeeds } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { AppHeader } from "@/components/app-header";
import { Button, Field, PageTitle, buttonStyles, inputStyles } from "@/components/ui";
import { getFoodNeeds } from "@/lib/data";
import { DIETS, LABELLED, NAMED_ONLY } from "@/lib/diet";
import { safeNext } from "@/lib/url";
import { getT } from "@/lib/i18n";
import type { Lang } from "@/lib/names";
import { SideRails } from "@/components/side-rails";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("My food needs", "내 식단 정보") };
}

/** Picture tiles: a big food emoji, its name in both languages, and a tick when chosen. */
function Choices({ title, hint, items, chosen, lang, diets = false }: {
  title: string;
  hint: string;
  items: { key: string; emoji: string; label: string; korean: string; hint?: string }[];
  chosen: string[];
  lang: Lang;
  /** "No meat"-style diets get a no-sign over their picture. */
  diets?: boolean;
}) {
  return (
    <fieldset>
      <legend className="font-display text-2xl font-extrabold tracking-tight">{title}</legend>
      <p className="mt-1 mb-3 max-w-[65ch] text-sm text-muted">{hint}</p>
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
        {items.map((item) => (
          <label key={item.key} title={item.hint}
            className="group relative flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[20px] border-2 border-line bg-surface p-2.5 text-center transition duration-200 hover:-translate-y-0.5 hover:border-ink has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:ring-2 has-focus-visible:ring-ink">
            <input type="checkbox" name="avoid" value={item.key} defaultChecked={chosen.includes(item.key)} className="peer sr-only" />
            <span aria-hidden className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full border-2 border-line bg-surface text-xs font-black text-transparent transition-colors peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent">✓</span>
            <span aria-hidden className="relative text-5xl leading-none transition-transform duration-200 group-hover:scale-110">
              {item.emoji}
              {diets && item.key.startsWith("no_") && <span className="absolute -right-2 -bottom-1 text-2xl">🚫</span>}
            </span>
            <span className="text-sm leading-tight font-bold">{lang === "ko" ? item.korean : item.label}</span>
            <span className="text-xs leading-tight text-muted">{lang === "ko" ? item.label : item.korean}</span>
            {item.hint && lang === "en" && <span className="text-[11px] leading-tight text-muted">{item.hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default async function FoodNeedsPage({ searchParams }: { searchParams: Promise<{ welcome?: string; next?: string }> }) {
  const params = await searchParams;
  const welcome = params.welcome === "1";
  const next = safeNext(params.next);
  const needs = await getFoodNeeds();
  const chosen = needs?.avoid ?? [];
  const { lang, t } = await getT();

  return (
    <>
      <AppHeader />
      <SideRails column="4xl" />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <PageTitle>{welcome ? t("What can't you eat?", "못 먹는 음식이 있나요?") : t("My food needs", "내 식단 정보")}</PageTitle>
        <p className="mt-3 max-w-[65ch] text-muted">
          {t("Tick everything you avoid. Menus and the food map then mark each dish for you. Only you can see this list: your group and its leader cannot.",
            "피하는 것을 모두 체크하세요. 메뉴와 푸드맵에서 메뉴마다 표시해 드려요. 이 목록은 나만 볼 수 있고, 그룹과 리더는 볼 수 없어요.")}
        </p>
        <ActionForm action={saveFoodNeeds} hidden={welcome ? { next } : {}} className="mt-8 space-y-9">
          <Choices lang={lang} title={t("Diets", "식단")} hint={t("Each one covers the foods it rules out.", "각 식단은 제외하는 음식을 모두 포함합니다.")} items={DIETS} chosen={chosen} diets />
          <Choices lang={lang} title={t("Allergies and foods brands must label", "표시 의무 알레르기 유발 식품")} hint={t("Korean restaurants label these 19, so the brand's list can show them.", "한국 식당은 이 19가지를 표시해야 해서 브랜드 목록에서 확인할 수 있어요.")} items={LABELLED} chosen={chosen} />
          <Choices lang={lang} title={t("Other foods", "기타 식품")} hint={t("Brands do not have to declare these. We can only warn when a dish names them, so a dish with no warning may still contain them.", "표시 의무가 없는 식품이에요. 메뉴 이름에 있을 때만 알려 드릴 수 있어서, 경고가 없어도 들어 있을 수 있어요.")} items={NAMED_ONLY} chosen={chosen} />
          <Field label={t("Anything else?", "그 밖에 피하는 것")} hint={t("Separate with commas, for example: cilantro, kiwi. We look for these words in dish names and ingredients.", "쉼표로 구분하세요. 예: 고수, 키위. 메뉴 이름과 재료에서 찾아 드려요.")}>
            <textarea name="note" rows={2} maxLength={300} defaultValue={needs?.note ?? ""} className={`${inputStyles} py-2.5`} />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <Button>{t("Save my food needs", "식단 정보 저장")}</Button>
            {welcome && <Link href={next} className={buttonStyles.secondary}>{t("Skip for now", "나중에 하기")}</Link>}
          </div>
        </ActionForm>
        <p className="mt-6 max-w-[65ch] text-xs leading-relaxed text-muted">
          {t("This is a guide built from what brands publish, not medical advice. Recipes change and kitchens share equipment, so with a serious allergy always confirm with the store.",
            "브랜드가 공개한 정보로 만든 안내이며 의학적 조언이 아닙니다. 레시피는 바뀔 수 있고 주방은 조리 기구를 함께 쓰므로, 알레르기가 심하다면 꼭 매장에 확인하세요.")}
        </p>
      </main>
    </>
  );
}
