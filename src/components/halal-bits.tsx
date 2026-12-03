import { setHalalReport } from "@/app/actions";
import { ActionForm } from "./action-form";
import { Button, inputStyles } from "./ui";
import { HALAL_LEVELS, HALAL_LEVEL_KEYS, type HalalStatus } from "@/lib/halal";
import type { Lang } from "@/lib/names";
import { translator } from "@/lib/names";

/** A short, honest badge: where the halal information comes from. */
export function HalalBadge({ status, lang }: { status: HalalStatus; lang: Lang }) {
  const t = translator(lang);
  if (status.kind === "reported" && status.level) {
    const level = HALAL_LEVELS[status.level];
    const n = status.counts[status.level] ?? 0;
    const good = status.level === "certified" || status.level === "self_certified";
    return (
      <span className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-bold ${good ? "bg-ok-soft text-on-ok-soft" : status.level === "not_halal" ? "bg-danger-soft text-on-danger-soft" : "bg-warn-soft text-on-warn-soft"}`}>
        {level.emoji} {lang === "ko" ? level.ko : level.en} · {t(`${n} ${n === 1 ? "member" : "members"}`, `${n}명 제보`)}
      </span>
    );
  }
  if (status.kind === "tagged") return <span className="inline-flex items-center gap-1 rounded-lg bg-ok-soft px-2 py-0.5 text-xs font-bold text-on-ok-soft">🗺️ {t("Tagged halal on OpenStreetMap", "OpenStreetMap 할랄 표시")}</span>;
  if (status.kind === "maybe") return <span className="inline-flex items-center gap-1 rounded-lg bg-soft px-2 py-0.5 text-xs font-bold text-muted">❓ {t("Often halal cuisine: ask to confirm", "할랄이 많은 요리: 확인 필요")}</span>;
  return null;
}

/** "I know this place": one tap per level, plus an optional note, like "KMF certificate on the wall". */
export function HalalReportForm({ placeId, status, lang }: { placeId: string; status: HalalStatus; lang: Lang }) {
  const t = translator(lang);
  return (
    <ActionForm action={setHalalReport} hidden={{ place: placeId }} className="space-y-3">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t("What do you know about this place?", "이 식당에 대해 아는 것은?")}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {HALAL_LEVEL_KEYS.map((key) => (
            <label key={key} className="flex min-h-16 cursor-pointer flex-col justify-center rounded-xl border border-line bg-surface p-2.5 text-sm transition-colors hover:border-ink has-checked:border-accent has-checked:bg-accent-soft">
              <input type="radio" name="level" value={key} defaultChecked={status.mine?.level === key} className="sr-only" required />
              <span className="font-bold">{HALAL_LEVELS[key].emoji} {lang === "ko" ? HALAL_LEVELS[key].ko : HALAL_LEVELS[key].en}</span>
              <span className="text-xs text-muted">{lang === "ko" ? HALAL_LEVELS[key].hint[1] : HALAL_LEVELS[key].hint[0]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <input name="note" maxLength={200} defaultValue={status.mine?.note ?? ""} className={inputStyles}
        placeholder={t("How do you know? e.g. KMF certificate on the wall", "어떻게 알았나요? 예: 벽에 KMF 인증서")} />
      <div className="flex flex-wrap gap-2">
        <Button>{status.mine ? t("Update my report", "제보 수정") : t("Share with everyone", "모두와 공유")}</Button>
      </div>
      <p className="text-xs text-muted">{t("Others see how many members said what, never who. Please only report what you saw or asked.", "다른 사람에게는 몇 명이 뭐라고 했는지만 보이고, 누가 했는지는 보이지 않아요. 직접 보거나 물어본 것만 알려 주세요.")}</p>
    </ActionForm>
  );
}

export function TakeBackHalal({ placeId, lang }: { placeId: string; lang: Lang }) {
  const t = translator(lang);
  return (
    <ActionForm action={setHalalReport} hidden={{ place: placeId, level: "none" }}>
      <Button look="secondary">{t("Take back my report", "내 제보 취소")}</Button>
    </ActionForm>
  );
}
