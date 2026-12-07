import { notFound } from "next/navigation";
import { OrderSummary } from "@/components/order-summary";
import { SharesCard } from "@/components/organizer";
import { Card, Tag } from "@/components/ui";
import { getGroupContext, getPaid, getPicks, getUser } from "@/lib/data";
import { buildShares, buildSummary, feeFor, formatDate, memberAnswers, pilotMetrics, totalLabel } from "@/lib/round";
import { getT } from "@/lib/i18n";
import type { Member, Round } from "@/lib/types";

export default async function HistoryPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const context = await getGroupContext(code);
  if (!context) notFound();

  const { supabase } = await getUser();
  const { lang, t } = await getT();
  const { data } = await supabase
    .from("order_rounds")
    .select("*")
    .eq("group_id", context.group.id)
    .neq("status", "open")
    .order("created_at", { ascending: false })
    .limit(30);
  const rounds = (data ?? []) as Round[];
  const [picks, payments] = await Promise.all([getPicks(rounds.map((r) => r.id)), getPaid(rounds.map((r) => r.id))]);

  if (rounds.length === 0) return <Card className="p-8 text-center text-muted">{t("Finished rounds will appear here.", "끝난 라운드가 여기에 표시됩니다.")}</Card>;

  const metrics = pilotMetrics(rounds, picks, context.members.length);
  const percent = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)}%`);
  const stats: [string, string, string][] = [
    ["📅", String(metrics.rounds), t("lunches organised", "번의 점심 주문")],
    ["🗓️", String(metrics.weeksActive), t("weeks in use", "주 동안 사용")],
    ["🙋", percent(metrics.participation), t("of members answer", "멤버 응답률")],
    ["⏱️", metrics.minutesToFinalize === null ? "–" : t(`${Math.round(metrics.minutesToFinalize)} min`, `${Math.round(metrics.minutesToFinalize)}분`), t("from first answer to order ready", "첫 응답부터 주문 확정까지")],
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <Card className="p-4 sm:p-5">
        <h2 className="font-display text-xl font-extrabold tracking-tight">{t("How this group is doing", "이 그룹의 사용 현황")}</h2>
        <p className="text-sm text-muted">{t("The numbers the pilot is measured on, from the last 30 rounds.", "파일럿 평가 지표예요. 최근 30번의 라운드 기준입니다.")}</p>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map(([icon, value, label]) => (
            <div key={label} className="rounded-xl bg-soft p-3">
              <dt className="text-xs text-muted"><span aria-hidden>{icon} </span>{label}</dt>
              <dd className="font-display text-2xl font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <ul className="space-y-3">
        {rounds.map((round) => {
          const roundPicks = picks.filter((p) => p.round_id === round.id);
          // People who have since left the group are still part of what was ordered.
          const known = new Set(context.members.map((m) => m.user_id));
          const former = [...new Set(roundPicks.filter((p) => !known.has(p.user_id)).map((p) => p.user_id))]
            .map((id): Member => ({ user_id: id, role: "member", name: t("Former member", "나간 멤버"), avatar: null }));
          const everyone = [...context.members, ...former];
          const summaries = buildSummary(memberAnswers(everyone, roundPicks));
          const shares = buildShares(summaries, context.fees, round.mode, everyone);
          const paid = new Set(payments.filter((p) => p.round_id === round.id).map((p) => p.user_id));
          const feeOf = (id: string) => feeFor(context.fees.find((f) => f.restaurant_id === id), round.mode);
          const total = summaries.reduce((sum, s) => sum + s.total + feeOf(s.restaurant.id), 0);
          const unpriced = summaries.reduce((sum, s) => sum + s.unpriced, 0);
          const unpaid = shares.filter((s) => !paid.has(s.user_id)).length;
          return (
            <li key={round.id}>
              <Card>
                <details>
                  <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 p-4">
                    <span className="font-display text-xl font-extrabold tracking-tight">{round.title}</span>
                    <span className="text-sm text-muted">{formatDate(round.created_at, lang)}, {totalLabel(total, unpriced, lang)}</span>
                    <Tag tone={round.status === "ordered" ? "neutral" : "accent"}>{round.status === "ordered" ? t("Ordered", "주문 완료") : t("Not marked as ordered", "주문 완료 표시 안 됨")}</Tag>
                    {shares.length > 0 && <Tag tone={unpaid ? "accent" : "neutral"}>{unpaid ? t(`${unpaid} not paid`, `${unpaid}명 미송금`) : t("All paid", "모두 송금")}</Tag>}
                  </summary>
                  <div className="space-y-3 border-t border-line p-4">
                    {summaries.length === 0 && <p className="text-sm text-muted">{t("Nobody picked anything.", "아무도 메뉴를 고르지 않았습니다.")}</p>}
                    {summaries.map((s) => <OrderSummary key={s.restaurant.id} summary={s} roundTitle={round.title} mode={round.mode} fees={context.fees.find((f) => f.restaurant_id === s.restaurant.id)} />)}
                    <SharesCard code={code} round={round} shares={shares} summaries={summaries} paid={paid}
                      paymentNote={context.group.payment_note} userId={context.userId} isLeader={context.isLeader} />
                  </div>
                </details>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
