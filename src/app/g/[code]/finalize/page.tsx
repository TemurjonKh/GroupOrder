import Link from "next/link";
import { notFound } from "next/navigation";
import { finalizeRound, markOrdered, remindNoAnswer, removePickLine } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { LiveRefresh } from "@/components/client-bits";
import { OrderSummary } from "@/components/order-summary";
import { FeesForm, ReopenList, RoundSettingsForm, SharesCard } from "@/components/organizer";
import { RoundBar } from "@/components/round-bar";
import { Avatar, Button, Card, StickyBar } from "@/components/ui";
import { ArrivalPlanner } from "@/components/arrival-planner";
import { getGroupContext, getRestaurantDistances } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { restaurantName } from "@/lib/names";
import { buildShares, buildSummary, feeFor, fromMinutes, roundPhase, toMinutes, toSeoulInput, totalLabel, typicalPrepMinutes } from "@/lib/round";

/** Lunch on the table 40 minutes after picks close, on a 5-minute mark; noon with no deadline. */
function defaultArrival(deadline: string | null) {
  if (!deadline) return "12:00";
  const at = toMinutes(toSeoulInput(deadline).slice(11, 16)) + 40;
  return fromMinutes(Math.ceil(at / 5) * 5);
}

export default async function FinalizePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const context = await getGroupContext(code);
  if (!context) notFound();
  const { group, round, answers, counts, isLeader, members, fees, paid, userId } = context;
  const { lang, t } = await getT();

  if (!isLeader) return <p className="text-muted">{t("Only a group leader can finalize a round.", "그룹 리더만 라운드를 확정할 수 있습니다.")}</p>;
  if (!round) return <Card className="p-8 text-center text-muted">{t("There is no round to finalize.", "확정할 라운드가 없습니다.")}</Card>;

  const hidden = { code, round: round.id };
  const summaries = buildSummary(answers);
  const shares = buildShares(summaries, fees, round.mode, members);
  const open = round.status === "open";
  const closed = roundPhase(round) === "closed";
  const missing = answers.filter((a) => a.kind === "no_answer");
  const skipped = answers.filter((a) => a.kind === "skipped");
  const joining = answers.filter((a) => a.kind === "joining");
  const feeOf = (id: string) => feeFor(fees.find((f) => f.restaurant_id === id), round.mode);
  const grandTotal = summaries.reduce((sum, s) => sum + s.total + feeOf(s.restaurant.id), 0);
  const grandUnpriced = summaries.reduce((sum, s) => sum + s.unpriced, 0);
  const distances = await getRestaurantDistances(group, summaries.map((s) => s.restaurant));

  return (
    <div className="has-bar space-y-5">
      <LiveRefresh groupId={group.id} roundId={round.id} />
      <RoundBar round={round} counts={counts} />
      {open && <RoundSettingsForm code={code} round={round} />}

      {open && missing.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-warn-soft px-5 py-3 text-on-warn-soft">
          <p className="font-semibold">⏳ {t(`${missing.length} still deciding`, `${missing.length}명 아직 고민 중`)}</p>
          <ActionForm action={remindNoAnswer} hidden={hidden}>
            <Button look="secondary">🔔 {t("Nudge them", "알림 보내기")}</Button>
          </ActionForm>
        </div>
      )}

      {(open || round.status === "finalized") && (
        <StickyBar>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-xs opacity-70">{t(`${counts.picked} picked`, `${counts.picked}명 선택`)}{summaries.length > 0 && ` · ${summaries.length} ${t(summaries.length === 1 ? "store" : "stores", "곳")}`}</span>
            <span className="block font-display text-base font-extrabold tabular-nums sm:text-lg">{totalLabel(grandTotal, grandUnpriced, lang)}</span>
          </span>
          {open ? (
            <ActionForm action={finalizeRound} hidden={hidden}>
              <Button className="min-h-12 px-6">✅ {missing.length > 0 ? t(`Finalize without ${missing.length}`, `${missing.length}명 빼고 확정`) : t("Finalize", "확정하기")}</Button>
            </ActionForm>
          ) : (
            <ActionForm action={markOrdered} hidden={hidden}>
              <Button className="min-h-12 px-6">🛵 {t("Mark as ordered", "주문 완료")}</Button>
            </ActionForm>
          )}
        </StickyBar>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
        <section aria-label={t("Order per restaurant", "식당별 주문")} className="space-y-3">
          {round.mode === "dine-in" && (
            <Card className="p-4 sm:p-5">
              <p className="font-display text-xl font-extrabold tracking-tight"><span aria-hidden>🍽️ </span>{t(`Table for ${counts.picked + counts.joining}`, `${counts.picked + counts.joining}명 자리`)}</p>
              <p className="text-sm text-muted">{t("Book or tell the restaurant this headcount. Dishes below are what people pre-ordered.", "식당에 이 인원으로 예약하거나 알려 주세요. 아래는 미리 고른 메뉴입니다.")}</p>
            </Card>
          )}
          {summaries.length === 0 && <Card className="p-8 text-center text-muted">{t("No picks yet.", "아직 고른 메뉴가 없습니다.")}</Card>}
          {summaries.map((summary) => (
            <OrderSummary
              key={summary.restaurant.id}
              summary={summary}
              roundTitle={round.title}
              fees={fees.find((f) => f.restaurant_id === summary.restaurant.id)}
              mode={round.mode}
              personAction={open ? (person) => (
                <>
                  <Link href={`/g/${code}/finalize/pick/${person.user_id}`} className="inline-flex min-h-11 items-center px-2 font-semibold text-on-accent-soft underline-offset-4 hover:underline">{t("Edit", "수정")}</Link>
                  <ActionForm action={removePickLine} hidden={{ ...hidden, line: person.pick_id }}>
                    <button aria-label={`Remove ${person.name}'s ${person.dish}`} className="min-h-11 cursor-pointer px-2 font-semibold text-danger underline-offset-4 hover:underline">{t("Remove", "빼기")}</button>
                  </ActionForm>
                </>
              ) : undefined}
            >
              {round.mode === "delivery" && (
                <FeesForm code={code} groupId={group.id} restaurantId={summary.restaurant.id} fees={fees.find((f) => f.restaurant_id === summary.restaurant.id)} />
              )}
            </OrderSummary>
          ))}
          {summaries.length > 0 && (
            <ArrivalPlanner
              mode={round.mode}
              defaultTarget={defaultArrival(round.deadline)}
              stops={summaries.map((s) => ({ id: s.restaurant.id, name: restaurantName(s.restaurant, lang), distance: distances[s.restaurant.id] ?? null, prep: typicalPrepMinutes(s.restaurant.cuisine) }))}
            />
          )}
          {summaries.length > 1 && (
            <p className="px-1 text-right font-display text-xl font-extrabold tracking-tight">{t("All restaurants", "전체 식당")}: {totalLabel(grandTotal, grandUnpriced, lang)}</p>
          )}
          <SharesCard code={code} round={round} shares={shares} summaries={summaries} paid={paid}
            paymentNote={group.payment_note} userId={userId} isLeader={isLeader} />
        </section>
        <aside className="space-y-3">
          {open && closed && <ReopenList code={code} round={round} people={missing.map((a) => a.member)} />}
          <NameList
            emoji="🤔"
            title={t("No answer", "미응답")}
            names={missing.map((a) => a.member.name)}
            hint={open && missing.length > 0 ? t("Tap a name to pick for them.", "이름을 누르면 대신 고를 수 있습니다.") : undefined}
            hrefs={open ? missing.map((a) => `/g/${code}/finalize/pick/${a.member.user_id}`) : undefined}
          />
          {joining.length > 0 && <NameList emoji="🙋" title={t("Coming, no dish", "참석 (메뉴 없음)")} names={joining.map((a) => a.member.name)} />}
          <NameList emoji="🙅" title={t("Not joining", "불참")} names={skipped.map((a) => a.member.name)} />
        </aside>
      </div>
    </div>
  );
}

function NameList({ emoji, title, names, hrefs, hint }: { emoji: string; title: string; names: string[]; hrefs?: string[]; hint?: string }) {
  return (
    <Card className="p-4 sm:p-5">
      <h3 className="flex items-center gap-2 font-display text-lg font-extrabold tracking-tight">
        <span aria-hidden className="text-2xl">{emoji}</span>{title}
        <span className="ml-auto rounded-full bg-brand-gold px-2.5 py-0.5 text-sm">{names.length}</span>
      </h3>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      {names.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {names.map((name, i) => (
            <li key={`${name}${i}`}>
              {hrefs
                ? <Link href={hrefs[i]} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-accent py-1 pr-3 pl-1 font-semibold text-on-accent shadow-sm transition-colors hover:bg-accent-hover"><Avatar name={name} size={30} />{name} <span aria-hidden>✏️</span></Link>
                : <span className="inline-flex min-h-10 items-center gap-2 rounded-full bg-brand-gold-soft py-1 pr-3 pl-1 font-semibold ring-1 ring-brand-gold"><Avatar name={name} size={30} />{name}</span>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
