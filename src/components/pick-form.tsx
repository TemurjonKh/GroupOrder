import { leaderSetPick, setPick } from "@/app/actions";
import { ActionForm } from "./action-form";
import { getT } from "@/lib/i18n";
import { dishKind } from "@/lib/dish-kind";
import { restaurantKinds } from "@/lib/restaurant-kind";
import { Button, Field, inputStyles } from "./ui";
import type { MenuItem, OrderPick, Restaurant } from "@/lib/types";

// Café drinks whose brand lists no options still need the usual choices. The names stay in English
// in the stored pick, so the leader's copied order reads the same for everyone.
const TEMPERATURE = [["Iced", "🧊", "아이스"], ["Hot", "🔥", "따뜻하게"]] as const;
const SIZES = [["Regular", "🥤", "기본"], ["Large", "🧋", "큰 사이즈"]] as const;
const EXTRAS = [["Extra shot", "☕", "샷 추가"], ["Less ice", "🧊", "얼음 적게"], ["Less sweet", "🍬", "덜 달게"], ["Oat milk", "🌾", "오트밀크"], ["Decaf", "😴", "디카페인"]] as const;

// At a café, anything that is not food is a drink, even in a "New" section the menu sort cannot place.
const CAFE_FOOD = /샌드위치|샐러드|토스트|베이글|랩|파니니|케이크|케익|쿠키|빵|머핀|스콘|크루아상|크로와상|sandwich|salad|toast|bagel|wrap|panini|cake|cookie|bread|muffin|scone|croissant/i;
// Blended and fruit drinks only come cold, so they get no hot-or-iced choice.
const ALWAYS_COLD = /블렌디드|프라푸치노|스무디|에이드|빙수|쉐이크|셰이크|프라페|blended|frappuccino|smoothie|ade\b|shake|frappe/i;

const tile ="flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-semibold transition-colors hover:border-ink has-checked:border-accent has-checked:bg-accent-soft";

/** Choices for one dish. Used for a new pick, for editing, and by a leader for someone else. */
export async function PickForm({ code, roundId, item, restaurant, current, submitLabel, forUser, elsewhere = [] }: {
  code: string;
  roundId: string;
  item: MenuItem;
  /** The dish's restaurant: café drinks get temperature, size and extras. */
  restaurant?: Pick<Restaurant, "name" | "cuisine">;
  current?: OrderPick | null;
  submitLabel: string;
  /** Set when a leader is picking on someone's behalf. */
  forUser?: string;
  /** The person's dishes from other restaurants: they are asked whether to add this one or replace them. */
  elsewhere?: { name: string; restaurant: string }[];
}) {
  const { lang, t } = await getT();
  const names = `${item.name} ${item.name_en ?? ""}`;
  const kind = dishKind(item);
  const coffee = item.options.length === 0 && restaurant !== undefined && restaurantKinds(restaurant).includes("cafe")
    && (kind === "drink" || (kind === "meal" && !CAFE_FOOD.test(names)));
  const choices = [
    ...(ALWAYS_COLD.test(names) ? [] : [["Temperature", t("Hot or iced", "온도"), TEMPERATURE] as const]),
    ["Size", t("Size", "사이즈"), SIZES] as const,
  ];
  const chosenExtras = (current?.options["Extras"] ?? "").split(" + ");
  return (
    <ActionForm
      action={forUser ? leaderSetPick : setPick}
      hidden={{ code, round: roundId, item: item.id, ...(forUser ? { user: forUser } : {}) }}
      className="space-y-4"
    >
      {item.options.map((option) => (
        <Field key={option.name} label={option.name}>
          <select name={`option:${option.name}`} defaultValue={current?.options[option.name]} className={inputStyles}>
            {option.choices.map((choice) => <option key={choice}>{choice}</option>)}
          </select>
        </Field>
      ))}
      {coffee && (
        <div className="space-y-3">
          {choices.map(([name, label, values]) => (
            <fieldset key={name}>
              <legend className="mb-1.5 text-sm font-medium">{label}</legend>
              <div className="grid grid-cols-2 gap-2">
                {values.map(([value, emoji, korean]) => (
                  <label key={value} className={tile}>
                    <input type="radio" name={`option:${name}`} value={value} defaultChecked={(current?.options[name] ?? values[0][0]) === value} className="sr-only" />
                    <span aria-hidden className="text-xl">{emoji}</span>{lang === "ko" ? korean : value}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">{t("Extras (optional)", "추가 옵션 (선택)")}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {EXTRAS.map(([value, emoji, korean]) => (
                <label key={value} className={tile}>
                  <input type="checkbox" name="option:Extras" value={value} defaultChecked={chosenExtras.includes(value)} className="sr-only" />
                  <span aria-hidden className="text-xl">{emoji}</span>{lang === "ko" ? korean : value}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="text-xs text-muted">{t("A larger size or extras can cost more at the counter; the price here is the menu price.", "사이즈 업이나 추가 옵션은 매장에서 추가 요금이 붙을 수 있어요. 여기 가격은 메뉴 가격이에요.")}</p>
        </div>
      )}
      <Field label={t("Quantity", "수량")}>
        <input name="qty" type="number" min={1} max={20} defaultValue={current?.qty ?? 1} className={inputStyles} />
      </Field>
      <Field label={t("Note (optional)", "요청 사항 (선택)")}>
        <input name="note" maxLength={200} defaultValue={current?.note ?? ""} placeholder={t("No pickles", "피클 빼 주세요")} className={inputStyles} />
      </Field>
      {elsewhere.length > 0 ? (
        <div role="group" aria-label={t("Add or replace", "추가 또는 교체")} className="space-y-3 rounded-xl bg-accent-soft p-3.5 text-sm text-on-accent-soft">
          <p>
            {t("You already picked", "이미 고른 메뉴:")} <strong>{elsewhere.map((d) => `${d.name} (${d.restaurant})`).join(", ")}</strong>.{" "}
            {t(`Add this as well, or replace ${elsewhere.length === 1 ? "it" : "them"}?`, "이 메뉴를 추가할까요, 아니면 교체할까요?")}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button name="mode" value="add" className="w-full">{t("Add it too", "함께 추가")}</Button>
            <Button name="mode" value="replace" look="secondary" className="w-full">{t(`Replace my ${elsewhere.length === 1 ? "pick" : "picks"}`, "기존 메뉴 교체")}</Button>
          </div>
        </div>
      ) : (
        <Button className="w-full">{submitLabel}</Button>
      )}
    </ActionForm>
  );
}
