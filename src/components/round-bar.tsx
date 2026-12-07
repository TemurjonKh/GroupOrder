import { Countdown } from "./client-bits";
import { getT } from "@/lib/i18n";
import { MODE_LABELS, formatDate, formatTime, roundPhase } from "@/lib/round";
import type { Round } from "@/lib/types";

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <p className="font-display text-2xl leading-none font-extrabold sm:text-3xl">{value}</p>
      <p className="mt-1 text-xs font-medium text-on-accent/75">{label}</p>
    </div>
  );
}

export async function RoundBar({ round, counts }: {
  round: Round;
  counts: { picked: number; joining: number; skipped: number; noAnswer: number };
}) {
  const { lang, t } = await getT();
  const phase = roundPhase(round);
  const [icon, modeEn, modeKo] = MODE_LABELS[round.mode];
  const tags = {
    open: [t("Picks open", "주문 받는 중"), "accent"],
    closing: [t("Closing soon", "곧 마감"), "accent"],
    closed: [t("Deadline passed", "마감됨"), "ink"],
    finalized: [t("Finalized", "확정됨"), "ink"],
    ordered: [t("Ordered", "주문 완료"), "ink"],
  } as const;
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 rounded-[20px] bg-accent px-4 text-on-accent shadow-lift py-4 sm:gap-y-4 sm:px-5 sm:py-5 md:px-7">
      <div>
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-on-accent/85">
          {formatDate(round.created_at, lang)}
          <span className={`rounded-lg px-2 py-0.5 text-xs font-bold ${tags[phase][1] === "accent" ? "bg-brand-gold text-ink" : "bg-ink text-page"}`}>{tags[phase][0]}</span>
          <span className="rounded-lg bg-on-accent/15 px-2 py-0.5 text-xs font-semibold"><span aria-hidden>{icon}</span> {lang === "ko" ? modeKo : modeEn}</span>
        </p>
        <h2 className="mt-1 font-display text-3xl leading-none font-extrabold tracking-tight sm:text-4xl">{round.title}</h2>
        {round.deadline && round.status === "open" && (
          <p className={`mt-2 inline-flex flex-wrap items-center gap-x-2 rounded-full px-3 py-1 text-sm font-bold ${phase === "open" ? "bg-surface text-ink" : "bg-danger-soft text-on-danger-soft"}`}>
            <span aria-hidden>⏰</span>
            {t(`Picks close at ${formatTime(round.deadline)}`, `${formatTime(round.deadline)} 마감`)}
            {round.deadline && <Countdown deadline={round.deadline} className="font-normal" />}
          </p>
        )}
      </div>
      <div className="flex gap-6 sm:gap-7">
        {round.mode === "dine-in"
          ? <Stat value={counts.picked + counts.joining} label={t("Coming", "참석")} />
          : <Stat value={counts.picked} label={t("Picked", "선택함")} />}
        <Stat value={counts.skipped} label={t("Not joining", "불참")} />
        <Stat value={counts.noAnswer} label={t("No answer", "미응답")} />
      </div>
    </div>
  );
}
