import { reopenFor, saveFees, saveRoundSettings, setPaid } from "@/app/actions";
import { ActionForm } from "./action-form";
import { CopyButton, DownloadButton } from "./client-bits";
import { Avatar, Button, Card, Field, inputStyles } from "./ui";
import { getT } from "@/lib/i18n";
import { MODE_LABELS, formatKrw, formatTime, roundCsv, sharesText, toSeoulInput, totalLabel, type RestaurantSummary, type Share } from "@/lib/round";
import type { Member, RestaurantFees, Round, RoundMode } from "@/lib/types";

/** The leader names the round, sets when picks close, and picks delivery, pickup or eating together. */
export async function RoundSettingsForm({ code, round }: { code: string; round: Round }) {
  const { lang, t } = await getT();
  const [emoji, en, ko] = MODE_LABELS[round.mode];
  const chip = "inline-flex items-center gap-1.5 rounded-full bg-soft px-3 py-1.5 text-sm font-semibold";
  return (
    <Card className="overflow-hidden">
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 p-4 md:px-5 [&::-webkit-details-marker]:hidden">
          <span className={chip}>📝 {round.title}</span>
          <span className={chip}>⏰ {round.deadline ? formatTime(round.deadline) : t("No deadline", "마감 없음")}</span>
          <span className={chip}><span aria-hidden>{emoji}</span> {lang === "ko" ? ko : en}</span>
          <span className="ml-auto inline-flex min-h-9 items-center rounded-full border border-line px-3 text-sm font-semibold transition-colors group-open:bg-ink group-open:text-page hover:border-ink">
            <span className="group-open:hidden">✏️ {t("Edit", "수정")}</span>
            <span className="hidden group-open:inline">{t("Close", "닫기")}</span>
          </span>
        </summary>
      <ActionForm action={saveRoundSettings} hidden={{ code, round: round.id }} className="space-y-3 border-t border-line p-4 md:px-5">
        <Field label={t("Title", "제목")}>
          <input name="title" maxLength={80} defaultValue={round.title} className={inputStyles} />
        </Field>
        <Field label={t("Picks close at (Seoul time)", "주문 마감 (서울 시간)")} hint={t("Reminders go out 30 and 5 minutes before. Leave empty for no deadline.", "마감 30분 전과 5분 전에 알림이 갑니다. 비워 두면 마감이 없습니다.")}>
          <input name="deadline" type="datetime-local" defaultValue={round.deadline ? toSeoulInput(round.deadline) : ""} className={inputStyles} />
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">{t("How are we eating?", "어떻게 먹나요?")}</legend>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(MODE_LABELS) as RoundMode[]).map((mode) => (
              <label key={mode} className="flex min-h-16 cursor-pointer flex-col items-center justify-center rounded-xl border border-line bg-surface p-2 text-center text-xs font-semibold transition-colors hover:border-ink has-checked:border-accent has-checked:bg-accent-soft">
                <input type="radio" name="mode" value={mode} defaultChecked={round.mode === mode} className="sr-only" />
                <span aria-hidden className="text-2xl">{MODE_LABELS[mode][0]}</span>
                {lang === "ko" ? MODE_LABELS[mode][2] : MODE_LABELS[mode][1]}
              </label>
            ))}
          </div>
        </fieldset>
        <Button>{t("Save", "저장")}</Button>
      </ActionForm>
      </details>
    </Card>
  );
}

/** After the deadline: let one person answer again. */
export async function ReopenList({ code, round, people }: { code: string; round: Round; people: Member[] }) {
  const { t } = await getT();
  if (people.length === 0) return null;
  return (
    <Card className="p-4 sm:p-5">
      <h3 className="font-display text-lg font-extrabold tracking-tight">{t("Reopen for one person", "한 명만 다시 열기")}</h3>
      <p className="text-sm text-muted">{t("The deadline has passed. Let someone who missed it answer now; everyone else stays locked.", "마감이 지났어요. 놓친 사람만 응답할 수 있게 열어 줄 수 있어요. 다른 사람은 그대로 잠겨 있어요.")}</p>
      <ul className="mt-2 space-y-1">
        {people.map((m) => (
          <li key={m.user_id} className="flex items-center justify-between gap-2 text-sm">
            <span className="font-semibold">{m.name}</span>
            {round.reopened_for.includes(m.user_id)
              ? <span className="text-muted">{t("Reopened", "다시 열림")}</span>
              : (
                <ActionForm action={reopenFor} hidden={{ code, round: round.id, user: m.user_id }}>
                  <Button look="secondary">{t("Reopen", "다시 열기")}</Button>
                </ActionForm>
              )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** A store's delivery fee and minimum order, entered by the leader from the delivery app. */
export async function FeesForm({ code, groupId, restaurantId, fees }: { code: string; groupId: string; restaurantId: string; fees?: RestaurantFees }) {
  const { lang, t } = await getT();
  const set = fees && (fees.delivery_fee !== null || fees.min_order !== null);
  return (
    <details className="group mt-2">
      <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        {set ? (
          <>
            {fees.delivery_fee !== null && <span className="rounded-full bg-surface px-3 py-1 text-muted">🛵 {formatKrw(fees.delivery_fee, lang)}</span>}
            {fees.min_order !== null && <span className="rounded-full bg-surface px-3 py-1 text-muted">🧾 {t("min", "최소")} {formatKrw(fees.min_order, lang)}</span>}
            <span className="text-on-accent-soft">✏️ {t("Edit fees", "수정")}</span>
          </>
        ) : (
          <span className="rounded-full border border-dashed border-accent px-3 py-1 text-on-accent-soft">➕ {t("Add delivery fee & minimum", "배달비·최소 주문 입력")}</span>
        )}
      </summary>
      <ActionForm action={saveFees} hidden={{ code, group: groupId, restaurant: restaurantId }} className="grid grid-cols-2 items-end gap-2">
        <Field label={t("Delivery fee (₩)", "배달비 (원)")}>
          <input name="fee" inputMode="numeric" defaultValue={fees?.delivery_fee ?? ""} placeholder="3000" className={inputStyles} />
        </Field>
        <Field label={t("Minimum order (₩)", "최소 주문 (원)")}>
          <input name="min" inputMode="numeric" defaultValue={fees?.min_order ?? ""} placeholder="15000" className={inputStyles} />
        </Field>
        <p className="col-span-2 text-xs text-muted">{t("Copy these from Baemin or Coupang Eats: they differ by branch. Saved for this group's next rounds too.", "배민이나 쿠팡이츠에서 확인해 입력하세요. 지점마다 다릅니다. 이 그룹의 다음 라운드에도 쓰입니다.")}</p>
        <Button look="secondary" className="col-span-2">{t("Save", "저장")}</Button>
      </ActionForm>
    </details>
  );
}

/** Who owes the organiser what, with the delivery fee split, and who has paid. */
export async function SharesCard({ code, round, shares, summaries, paid, paymentNote, userId, isLeader }: {
  code: string; round: Round; shares: Share[]; summaries: RestaurantSummary[]; paid: Set<string>;
  paymentNote: string | null; userId: string; isLeader: boolean;
}) {
  const { lang, t } = await getT();
  if (shares.length === 0) return null;
  const departments = [...new Set(shares.map((s) => s.department).filter(Boolean))] as string[];
  const paidCount = shares.filter((s) => paid.has(s.user_id)).length;
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-xl font-extrabold tracking-tight">💸 {t("Who owes what", "누가 얼마 내나요")}</h3>
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${paidCount === shares.length ? "bg-ok-soft text-on-ok-soft" : "bg-soft"}`}>
          {paidCount === shares.length ? t("🎉 Everyone paid", "🎉 모두 송금") : t(`${paidCount} of ${shares.length} paid`, `${shares.length}명 중 ${paidCount}명 송금`)}
        </span>
      </div>
      <span className="mt-3 block h-2 overflow-hidden rounded-full bg-line">
        <span className="block h-full rounded-full bg-on-ok-soft transition-all" style={{ width: `${Math.round((paidCount / shares.length) * 100)}%` }} />
      </span>
      {paymentNote && <p className="mt-1 rounded-xl bg-soft px-3 py-2 text-sm"><span aria-hidden>💳 </span>{t("Send to", "송금처")}: <strong>{paymentNote}</strong></p>}
      <ul className="mt-2 divide-y divide-line">
        {shares.map((s) => {
          const isPaid = paid.has(s.user_id);
          const canMark = isLeader || s.user_id === userId;
          return (
            <li key={s.user_id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5 text-sm">
              <span className="flex min-w-0 items-center gap-3">
                <Avatar name={s.name} size={36} />
                <span className="min-w-0">
                  <strong>{s.name}</strong>{s.department && <span className="text-muted"> · {s.department}</span>}
                  {s.fee > 0 && <span className="block text-xs text-muted">🛵 {t(`incl. ${formatKrw(s.fee)} delivery`, `배달비 ${formatKrw(s.fee, "ko")} 포함`)}</span>}
                </span>
              </span>
              <span className="flex items-center gap-2">
                <span className="font-bold tabular-nums">{totalLabel(s.total, s.unpriced, lang)}</span>
                {canMark ? (
                  <ActionForm action={setPaid} hidden={{ code, round: round.id, user: s.user_id, paid: isPaid ? "0" : "1" }}>
                    <button aria-pressed={isPaid} className={`min-h-9 cursor-pointer rounded-full px-3 text-xs font-bold transition-colors ${isPaid ? "bg-ok-soft text-on-ok-soft" : "border border-line hover:border-ink"}`}>
                      {isPaid ? t("✅ Paid", "✅ 송금함") : t("Mark paid", "송금 표시")}
                    </button>
                  </ActionForm>
                ) : (
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${isPaid ? "bg-ok-soft text-on-ok-soft" : "bg-soft text-muted"}`}>{isPaid ? t("✅ Paid", "✅ 송금함") : t("Not yet", "아직")}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {departments.length > 1 && (
        <div className="mt-3 border-t border-line pt-3 text-sm">
          <h4 className="font-semibold">{t("By department", "부서별")}</h4>
          <ul className="mt-1 space-y-0.5">
            {departments.map((d) => {
              const mine = shares.filter((s) => s.department === d);
              return (
                <li key={d} className="flex justify-between gap-3">
                  <span>{d} ({mine.length})</span>
                  <span className="tabular-nums">{totalLabel(mine.reduce((n, s) => n + s.total, 0), mine.reduce((n, s) => n + s.unpriced, 0), lang)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyButton text={sharesText(shares, round.title, paymentNote, paid)} label={t("💬 Copy for KakaoTalk", "💬 카카오톡용 복사")} />
        {isLeader && <DownloadButton filename={`${round.title}-${round.created_at.slice(0, 10)}.csv`} text={roundCsv(summaries, shares, paid)} label={t("Download spreadsheet", "엑셀로 받기")} />}
      </div>
      <p className="mt-2 text-xs text-muted">{t("A record only: the app does not move money.", "기록용이에요. 앱에서 돈이 오가지는 않아요.")}</p>
    </Card>
  );
}
