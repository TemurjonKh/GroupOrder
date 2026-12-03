"use client";

import { useState } from "react";
import { useT } from "./lang";
import { CopyButton } from "./client-bits";
import { RIDER_PICKUP_MIN, formatDistance, fromMinutes, planArrival, toMinutes, walkMinutes, type ArrivalStop } from "@/lib/round";
import type { RoundMode } from "@/lib/types";

/**
 * The synchronized-arrival plan: pick when lunch should be on the table, and see when to order
 * from each restaurant so everything lands together. Cooking times are editable estimates.
 */
export function ArrivalPlanner({ stops, mode, defaultTarget }: { stops: ArrivalStop[]; mode: RoundMode; defaultTarget: string }) {
  const t = useT();
  const [target, setTarget] = useState(defaultTarget);
  const [prep, setPrep] = useState<Record<string, number>>(() => Object.fromEntries(stops.map((s) => [s.id, s.prep])));
  const at = /^\d{2}:\d{2}$/.test(target) ? toMinutes(target) : toMinutes(defaultTarget);
  const plan = planArrival(stops.map((s) => ({ ...s, prep: prep[s.id] ?? s.prep })), mode, at);
  const spread = plan.length > 1 ? plan.at(-1)!.orderAt - plan[0].orderAt : 0;
  const farthest = Math.max(...stops.map((s) => s.distance ?? 0));

  const goal = mode === "delivery" ? t("Everything arrives at", "모두 도착 시간") : mode === "pickup" ? t("Pick everything up at", "모두 픽업 시간") : t("We sit down at", "자리에 앉는 시간");
  const copy = [
    `🍱 ${goal} ${fromMinutes(at)}`,
    ...plan.map((p) => `• ${fromMinutes(p.orderAt)} ${t("order", "주문")}: ${p.name}`),
  ].join("\n");

  return (
    <section aria-label={t("Arrival plan", "도착 계획")} className="overflow-hidden rounded-[20px] border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-soft/60 p-4 md:px-5">
        <div>
          <h3 className="font-display text-xl font-extrabold tracking-tight">⏱️ {t("Arrive together", "같이 도착하기")}</h3>
          <p className="text-sm text-muted">
            {mode === "delivery" ? t("Order the slowest first, so everyone's food lands at the same time.", "오래 걸리는 곳부터 주문해서, 모두의 음식이 동시에 도착하게.")
              : mode === "pickup" ? t("Order so every store has it ready when you walk in.", "가게에 도착하면 바로 받을 수 있게 주문해요.")
              : t("Pre-order so the food is on the table when the team sits down. More lunch break, less waiting.", "팀이 앉을 때 음식이 나오도록 미리 주문해요. 기다림은 줄이고 점심시간은 길게.")}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          {goal}
          <input type="time" value={target} onChange={(e) => setTarget(e.target.value)} step={300}
            className="min-h-11 rounded-xl border border-line bg-surface px-3 text-base font-bold tabular-nums focus:border-accent" />
        </label>
      </div>

      <ol className="relative space-y-0 p-4 md:px-5">
        {plan.map((p, i) => (
          <li key={p.id} className="relative flex gap-3 pb-4 last:pb-0">
            {/* The timeline's line and dot. */}
            {i < plan.length - 1 && <span aria-hidden className="absolute top-8 bottom-0 left-[1.6rem] w-0.5 bg-line" />}
            <span className={`relative z-10 flex h-8 min-w-[3.25rem] items-center justify-center rounded-full px-2 text-sm font-extrabold tabular-nums ${i === 0 ? "bg-accent text-on-accent" : "bg-ink text-page"}`}>{fromMinutes(p.orderAt)}</span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">{t(`Order ${p.name}`, `${p.name} 주문`)}</p>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                <label className="inline-flex items-center gap-1">
                  🔥
                  <input type="number" min={0} max={120} value={prep[p.id] ?? p.prep} aria-label={t(`Cooking minutes at ${p.name}`, `${p.name} 조리 시간(분)`)}
                    onChange={(e) => setPrep({ ...prep, [p.id]: Number(e.target.value) || 0 })}
                    className="h-8 w-14 rounded-lg border border-line bg-surface px-1.5 text-center text-sm font-semibold text-ink tabular-nums focus:border-accent" />
                  {t("min cooking", "분 조리")}
                </label>
                {mode === "delivery" && <span>+ 🛵 {t(`${p.travel} min ride`, `배달 ${p.travel}분`)}{p.guessedDistance ? t(" (distance unknown)", " (거리 모름)") : ` (${formatDistance(stops.find((s) => s.id === p.id)!.distance!)})`}</span>}
                <span>→ {mode === "delivery" ? t(`arrives ${fromMinutes(p.arriveAt)}`, `${fromMinutes(p.arriveAt)} 도착`) : t(`ready ${fromMinutes(p.readyAt)}`, `${fromMinutes(p.readyAt)} 준비 완료`)}</span>
              </p>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-4 md:px-5">
        <p className="text-sm">
          {plan.length > 1
            ? t(`🗓️ Start at ${fromMinutes(plan[0].orderAt)}; the last order goes in ${spread} min later.`, `🗓️ ${fromMinutes(plan[0].orderAt)}에 시작, 마지막 주문은 ${spread}분 뒤.`)
            : t(`🗓️ Order at ${fromMinutes(plan[0]?.orderAt ?? at)}.`, `🗓️ ${fromMinutes(plan[0]?.orderAt ?? at)}에 주문하세요.`)}
          {mode !== "delivery" && ` ${t(`Leave about ${fromMinutes(at - walkMinutes(farthest))} (${walkMinutes(farthest)} min walk).`, `${fromMinutes(at - walkMinutes(farthest))}쯤 출발 (도보 ${walkMinutes(farthest)}분).`)}`}
        </p>
        <CopyButton text={copy} label={t("📋 Copy plan", "📋 계획 복사")} />
      </div>
      <p className="px-4 pb-4 text-xs text-muted md:px-5">
        {t(`Cooking times are typical estimates: change them to what the store or delivery app says. Rides assume about 15 km/h plus ${RIDER_PICKUP_MIN} min for a rider to reach the store.`,
          `조리 시간은 일반적인 추정치예요. 가게나 배달앱에 나온 시간으로 바꿔 주세요. 배달은 시속 약 15km와 라이더가 가게에 도착하는 ${RIDER_PICKUP_MIN}분을 가정해요.`)}
      </p>
    </section>
  );
}
